/* =====================================================================
   Central application configuration.
   When the PHP backend exists, set USE_MOCK_DATA to false and point
   API_BASE_URL at it. NEVER put database credentials or secrets here —
   this file is delivered to every browser.
   ===================================================================== */
window.APP_CONFIG = {
  APP_NAME: 'Green Surgical ERP',
  LOAD_SAMPLE_DATA: false,             // false = start completely empty (client enters their own data). true = load the sample company again
  USE_MOCK_DATA: true,                 // DEMO ONLY: true = browser localStorage demo data
  API_BASE_URL: '/medical-erp-api/api/v1', // future PHP REST API base (not used in demo mode)
  LOCALE: 'en-PK',
  CURRENCY: 'PKR',
  DATE_FORMAT: 'DD/MM/YYYY',           // Pakistani date format
  DEFAULT_PAGE_SIZE: 10,
  DEMO_STORAGE_KEY: 'greensurgical_db_v2',
  DEMO_USER_KEY: 'greensurgical_user',
  DEMO_NOTICE: 'Your data is stored only in this browser (localStorage). It is NOT secure and NOT a database. Clearing browser data erases it.'
};
