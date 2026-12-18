import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'.',testMatch:'browser.spec.mjs',use:{baseURL:'http://127.0.0.1:8765',browserName:'chromium'},webServer:{command:'python -m http.server 8765 --bind 127.0.0.1 --directory ..',url:'http://127.0.0.1:8765/demo-engine/',reuseExistingServer:false,timeout:15000}});
