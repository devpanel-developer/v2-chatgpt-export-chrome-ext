/**
 * Background Service Worker
 *
 * Handles Google OAuth and Google Docs API calls.
 * Content scripts cannot make cross-origin API calls directly,
 * so they send messages here for processing.
 */

const DOCS_API = 'https://docs.googleapis.com/v1/documents';

/**
 * Get an OAuth2 token via Chrome's identity API.
 * interactive: true shows the account picker.
 */
function getAuthToken(interactive) {
  return new Promise(function (resolve, reject) {
    chrome.identity.getAuthToken({ interactive: interactive }, function (token) {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(token);
      }
    });
  });
}

/**
 * Remove a cached auth token and get a fresh one.
 */
async function refreshToken(oldToken) {
  return new Promise(function (resolve, reject) {
    chrome.identity.removeCachedAuthToken({ token: oldToken }, function () {
      chrome.identity.getAuthToken({ interactive: true }, function (token) {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          resolve(token);
        }
      });
    });
  });
}

/**
 * Make an authenticated fetch call to a Google API.
 * Retries once on 401 with a refreshed token.
 */
async function googleFetch(url, options, token) {
  if (!options.headers) options.headers = {};
  options.headers['Authorization'] = 'Bearer ' + token;
  options.headers['Content-Type'] = 'application/json';

  let response = await fetch(url, options);

  // Retry on 401 with refreshed token
  if (response.status === 401) {
    const newToken = await refreshToken(token);
    options.headers['Authorization'] = 'Bearer ' + newToken;
    response = await fetch(url, options);
  }

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error('Google API error (' + response.status + '): ' + errBody);
  }

  return response.json();
}

/**
 * Handle messages from the content script.
 */
chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  if (message.action === 'google-auth') {
    handleGoogleAuth(sendResponse);
    return true; // async response
  }

  if (message.action === 'google-docs-create') {
    handleCreateDoc(message, sendResponse);
    return true; // async response
  }

  if (message.action === 'google-auth-switch') {
    handleSwitchAccount(sendResponse);
    return true; // async response
  }
});

/**
 * Authenticate with Google.
 */
async function handleGoogleAuth(sendResponse) {
  try {
    const token = await getAuthToken(true);
    sendResponse({ success: true, token: token });
  } catch (err) {
    sendResponse({ success: false, error: err.message });
  }
}

/**
 * Create a Google Doc and populate it with content.
 */
async function handleCreateDoc(message, sendResponse) {
  try {
    const token = await getAuthToken(false);

    // Step 1: Create a blank document
    const createResult = await googleFetch(DOCS_API, {
      method: 'POST',
      body: JSON.stringify({ title: message.title }),
    }, token);

    const docId = createResult.documentId;
    const docUrl = 'https://docs.google.com/document/d/' + docId + '/edit';

    // Step 2: Populate the document with batchUpdate
    if (message.requests && message.requests.length > 0) {
      await googleFetch(DOCS_API + '/' + docId + ':batchUpdate', {
        method: 'POST',
        body: JSON.stringify({ requests: message.requests }),
      }, token);
    }

    sendResponse({ success: true, url: docUrl, docId: docId });
  } catch (err) {
    sendResponse({ success: false, error: err.message });
  }
}

/**
 * Switch Google account: clear cached tokens and re-authenticate.
 */
async function handleSwitchAccount(sendResponse) {
  try {
    const oldToken = await getAuthToken(false).catch(function () { return null; });
    if (oldToken) {
      // Revoke the token on Google's server
      await fetch('https://accounts.google.com/o/oauth2/revoke?token=' + oldToken);
      // Remove from Chrome's cache
      await new Promise(function (resolve) {
        chrome.identity.removeCachedAuthToken({ token: oldToken }, resolve);
      });
    }
    // Re-authenticate (will show account picker)
    const newToken = await getAuthToken(true);
    sendResponse({ success: true, token: newToken });
  } catch (err) {
    sendResponse({ success: false, error: err.message });
  }
}
