// Copy to config.js next to your HTML pages and load it before the SDK.
//  - Same origin (recommended): serve the HTML from the API's origin or a reverse proxy => apiBaseUrl: ''
//  - Separate dev servers: apiBaseUrl: 'http://localhost:5080' AND add the page origin (e.g. http://localhost:5500)
//    to the API's Cors:AllowedOrigins. Use the same host name on both sides (localhost vs 127.0.0.1 are different sites).
window.TASKFLOW_CONFIG = {
  apiBaseUrl: '',
  loginPage: 'auth.html',
};
