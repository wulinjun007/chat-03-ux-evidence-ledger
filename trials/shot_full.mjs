import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME }); const p = await b.newPage({ viewport:{width:1280,height:900} });
await p.goto(process.env.BASE); await p.screenshot({ path: 'shot-full.png', fullPage: true }); await b.close();