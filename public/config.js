/**
 * Telegram Cloud — backend configuration
 *
 * Flask local/self-hosted (server.py):
 *   apiBase: ''   (the frontend calls /api/* on the same origin)
 *
 * GitHub Pages + Google Apps Script:
 *   Paste your deployed Apps Script Web App URL (it ends in /exec), e.g.
 *   apiBase: 'https://script.google.com/macros/s/AKfycb.../exec'
 */
window.TG_CONFIG = {
  apiBase: 'https://script.google.com/macros/s/AKfycbw8c6eMKNiRBYhVr3gB-AquxONQwMuzYTh7ur8ZUB80BZWlOOqJXun59Anf6dgU05p1JA/exec',
};
