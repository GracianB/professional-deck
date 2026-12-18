import {test, expect} from '@playwright/test';
test('agency decision and transactional rejection',async({page})=>{
 await page.goto('/demo-engine/');
 await expect(page.getByRole('heading',{name:'Agency Command Center'})).toBeVisible();
 const atlas=page.getByLabel('Atlas Studio allocated hours');
 await atlas.fill('18');await atlas.blur();
 await expect(page.locator('#metrics')).toContainText('756');
 await page.getByLabel('Lumen Retail allocated hours').fill('12');await page.getByLabel('Lumen Retail allocated hours').blur();
 await page.getByLabel('Nova Goods allocated hours').fill('9');await page.getByLabel('Nova Goods allocated hours').blur();
 await expect(page.getByRole('status')).toContainText('Decision rejected');
 await expect(page.getByLabel('Nova Goods allocated hours')).toHaveValue('0');
 await page.getByRole('button',{name:'Reset scenario'}).click();
 await expect(page.getByLabel('Atlas Studio allocated hours')).toHaveValue('0');
});
test('health decision and replay across reload',async({page})=>{
 await page.goto('/demo-engine/');
 await page.getByRole('button',{name:'Customer Health Engine'}).click();
 await page.getByLabel('Adoption (0–100)',{exact:true}).fill('95');await page.getByLabel('Adoption (0–100)',{exact:true}).blur();
 await expect(page.locator('#metrics')).toContainText('72.75');
 await page.getByRole('button',{name:'Save locally'}).click();
 await page.reload();
 await page.getByRole('button',{name:'Customer Health Engine'}).click();
 await page.getByRole('button',{name:'Load locally'}).click();
 await expect(page.getByLabel('Adoption (0–100)',{exact:true})).toHaveValue('95');
 await page.getByRole('button',{name:'Export JSON'}).click();
 await expect(page.getByLabel('Scenario JSON (synthetic decisions only)')).toHaveValue(/set-signal/);
});
test('marketing calculations, mobile layout and theme',async({page})=>{
 await page.setViewportSize({width:375,height:812});
 await page.goto('/demo-engine/');
 await page.getByRole('button',{name:'Marketing Performance Lab'}).click();
 await page.getByLabel('Spend',{exact:true}).fill('3000');await page.getByLabel('Spend',{exact:true}).blur();
 await expect(page.locator('#metrics')).toContainText('465');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
 await page.getByRole('button',{name:'Toggle light and dark theme'}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
});
