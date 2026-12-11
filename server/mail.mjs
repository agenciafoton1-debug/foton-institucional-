// Envio de e-mail do servidor. O plano grátis do Render bloqueia SMTP, então o caminho
// principal é uma API por HTTPS:
//   BREVO_API_KEY  -> Brevo (grátis até 300 e-mails/dia; remetente = e-mail verificado na Brevo)
//   RESEND_API_KEY -> Resend (exige domínio próprio verificado para mandar para outras pessoas)
//   SMTP_URL       -> SMTP comum (ex.: smtps://usuario:senha-de-app@smtp.gmail.com:465), só em plano pago
// MAIL_FROM: remetente, ex.: "Site da Fóton <avisos@seudominio.com.br>" ou um Gmail verificado na Brevo.
import nodemailer from 'nodemailer';

const env = process.env;
// "Fulano <a@b.com>" -> {name, email}
const parseAddr = s => { const m = String(s).match(/^\s*(.*?)\s*<([^>]+)>\s*$/); return m ? {name: m[1].replace(/^"|"$/g, ''), email: m[2].trim()} : {email: String(s).trim()}; };
export const recipients = () => (env.LEAD_NOTIFY_TO || '').split(/[,;\s]+/).map(s => s.trim()).filter(s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
export const provider = () => env.BREVO_API_KEY ? 'brevo' : env.RESEND_API_KEY ? 'resend' : env.SMTP_URL ? 'smtp' : '';
export const mailReady = () => !!provider() && !!env.MAIL_FROM && recipients().length > 0;

let smtp = null;
export async function sendMail({to, subject, text, html, replyTo}){
  const from = parseAddr(env.MAIL_FROM), list = (Array.isArray(to) ? to : [to]).filter(Boolean);
  if (!list.length) throw new Error('Nenhum destinatário.');
  const p = provider();
  if (p === 'brevo') {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {method: 'POST', headers: {'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json'},
      body: JSON.stringify({sender: {name: from.name || 'Site da Fóton', email: from.email}, to: list.map(email => ({email})), subject, textContent: text, htmlContent: html, ...(replyTo ? {replyTo: {email: replyTo}} : {})})});
    if (!r.ok) throw new Error(`Brevo ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return;
  }
  if (p === 'resend') {
    const r = await fetch('https://api.resend.com/emails', {method: 'POST', headers: {authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json'},
      body: JSON.stringify({from: env.MAIL_FROM, to: list, subject, text, html, ...(replyTo ? {reply_to: replyTo} : {})})});
    if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return;
  }
  if (p === 'smtp') {
    smtp ||= nodemailer.createTransport(env.SMTP_URL, {connectionTimeout: 10_000});
    await smtp.sendMail({from: env.MAIL_FROM, to: list.join(', '), subject, text, html, replyTo});
    return;
  }
  throw new Error('Envio de e-mail não configurado (BREVO_API_KEY, RESEND_API_KEY ou SMTP_URL).');
}
