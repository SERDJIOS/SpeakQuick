import { env } from '../config/env.js';

// Шапка писем: значок «S» с зелёной точкой и надпись SpeakQuick с точкой — как логотип на сайте.
// Картинка берётся с сайта, поэтому в письме тот же значок, что во вкладке браузера и в Google.
export function emailBrandHtml() {
  const icon = new URL('/icon-192.png', env.clientUrl).toString();
  return `<table role="presentation" cellpadding="0" cellspacing="0"><tr>
    <td style="width:40px;height:40px;"><img src="${icon}" width="40" height="40" alt="SpeakQuick" style="display:block;width:40px;height:40px;border:0;border-radius:10px;"></td>
    <td style="padding-left:12px;font:700 20px/1 Arial,Helvetica,sans-serif;color:#111111;letter-spacing:-0.01em;">SpeakQuick<span style="color:#0FD680;">.</span></td>
  </tr></table>`;
}
