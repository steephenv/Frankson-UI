/**
 * The only file to edit when the API address changes.
 * Everything here is public. Never put passwords or API secrets in this file.
 */
(function configure() {
  const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);

  window.APP_CONFIG = {
    API_BASE_URL: isLocal
      ? 'http://localhost:4000/api'
      : 'https://api.yourweddingdomain.com/api', // PLACEHOLDER: your production API

    // Optional. With a Google Maps JavaScript API key (restricted to your domain in Google Cloud)
    // both venues appear on one styled map. Without it, a standard Google map shows one venue at a time.
    GOOGLE_MAPS_API_KEY: '',
  };
}());
