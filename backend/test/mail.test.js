import { test } from 'node:test';
import assert from 'node:assert/strict';

// Ключ Resend задаётся до загрузки настроек — так включается отправка через HTTPS.
process.env.RESEND_API_KEY = 're_test_key';
process.env.MAIL_FROM = 'SpeakQuick <hello@example.test>';
const { sendMail } = await import('../src/services/mail.service.js');

test('with a Resend key, mail is sent over HTTPS from the school address, keeping reply-to', async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({ id: 'resend-1' }), { status: 200 });
  };
  const info = await sendMail({
    from: 'SpeakQuick <hello@example.test>', to: 'student@example.test', replyTo: 'visitor@example.test',
    subject: 'SpeakQuick: Назначен урок', text: 'Привет', html: '<p>Привет</p>',
  }, { fetchImpl });
  assert.equal(info.messageId, 'resend-1');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.resend.com/emails');
  assert.equal(calls[0].options.headers.Authorization, 'Bearer re_test_key');
  const body = JSON.parse(calls[0].options.body);
  assert.equal(body.from, 'SpeakQuick <hello@example.test>');
  assert.deepEqual(body.to, ['student@example.test']);
  assert.equal(body.reply_to, 'visitor@example.test');
  assert.equal(body.subject, 'SpeakQuick: Назначен урок');
  assert.equal(body.html, '<p>Привет</p>');
});

test('a Resend error is reported, not swallowed', async () => {
  const fetchImpl = async () => new Response(JSON.stringify({ name: 'validation_error', message: 'The speakquick.online domain is not verified.' }), { status: 403 });
  await assert.rejects(sendMail({ from: 'a@example.test', to: 'b@example.test', subject: 'x', text: 'x' }, { fetchImpl }), /domain is not verified/);
});
