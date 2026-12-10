// Formulário de contato: valida, barra robôs, salva no banco e avisa por e-mail (se configurado).
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import {q, one} from './db.mjs';
import {rateLimit} from './auth.mjs';

const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// SMTP_URL ex.: smtps://usuario:senha@smtp.gmail.com:465 ; LEAD_NOTIFY_TO: quem recebe o aviso
const mailer = process.env.SMTP_URL ? nodemailer.createTransport(process.env.SMTP_URL) : null;
async function notify(lead){
  if (!mailer || !process.env.LEAD_NOTIFY_TO) return;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const site = (process.env.SITE_URL || '').replace(/\/$/, '');
  await mailer.sendMail({
    from: process.env.MAIL_FROM || process.env.LEAD_NOTIFY_TO,
    to: process.env.LEAD_NOTIFY_TO,
    replyTo: lead.email,
    subject: `Novo contato pelo site: ${lead.name}${lead.subject ? ' · ' + lead.subject : ''}`,
    text: `Nome: ${lead.name}\nE-mail: ${lead.email}\nWhatsApp: ${lead.phone || '-'}\nAssunto: ${lead.subject || '-'}\nPágina: ${lead.page || '-'}\n\n${lead.message}\n\nVer no painel: ${site}/admin/#/leads/${lead.id}`,
    html: `<p><b>Nome:</b> ${esc(lead.name)}<br><b>E-mail:</b> ${esc(lead.email)}<br><b>WhatsApp:</b> ${esc(lead.phone || '-')}<br><b>Assunto:</b> ${esc(lead.subject || '-')}</p><p style="white-space:pre-wrap">${esc(lead.message)}</p><p><a href="${site}/admin/#/leads/${lead.id}">Ver no painel</a></p>`,
  });
}

export async function createLead(req, res){
  const b = req.body || {};
  // campo invisível preenchido = robô; respondemos "ok" para ele não insistir
  if (b.website) return res.json({ok: true});
  // formulário enviado rápido demais depois de abrir a página também é robô
  if (b.t && Date.now() - Number(b.t) < 2500) return res.json({ok: true});
  if (!rateLimit('lead:' + req.ip, 5, 10 * 60_000)) return res.status(429).json({error: 'Recebemos várias mensagens seguidas. Tente de novo em alguns minutos ou chame no WhatsApp.'});
  const lead = {name: clip(b.nome, 120), email: clip(b.email, 200).toLowerCase(), phone: clip(b.tel, 40), subject: clip(b.assunto, 120), message: clip(b.msg, 5000), page: clip(b.page, 300)};
  if (!lead.name || !EMAIL.test(lead.email) || !lead.message) return res.status(400).json({error: 'Preencha nome, e-mail válido e mensagem.'});
  const ipHash = crypto.createHash('sha256').update((process.env.SESSION_SECRET || 'foton') + req.ip).digest('hex').slice(0, 16);
  const row = await one(`insert into leads (name, email, phone, subject, message, page, ip_hash, user_agent) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
    [lead.name, lead.email, lead.phone, lead.subject, lead.message, lead.page, ipHash, clip(req.get('user-agent'), 300)]);
  notify({...lead, id: row.id}).catch(e => console.error('Aviso de lead por e-mail falhou:', e.message));
  res.status(201).json({ok: true});
}

// ---------- painel ----------
const STATUS = ['novo', 'em_contato', 'cliente', 'descartado'];

export async function listLeads(req, res){
  const {status, q: term} = req.query, where = [], args = [];
  if (STATUS.includes(status)) { args.push(status); where.push(`status = $${args.length}`); }
  if (term) { args.push('%' + term + '%'); where.push(`(name ilike $${args.length} or email ilike $${args.length} or phone ilike $${args.length} or message ilike $${args.length})`); }
  const {rows} = await q(`select id, name, email, phone, subject, message, page, status, notes, created_at, updated_at from leads ${where.length ? 'where ' + where.join(' and ') : ''} order by created_at desc limit 500`, args);
  res.json({leads: rows});
}

export async function updateLead(req, res){
  const {status, notes} = req.body || {};
  if (status != null && !STATUS.includes(status)) return res.status(400).json({error: 'Situação inválida.'});
  const row = await one(`update leads set status = coalesce($1, status), notes = coalesce($2, notes), updated_at = now() where id = $3 returning *`, [status ?? null, notes != null ? clip(notes, 5000) : null, req.params.id]);
  row ? res.json({lead: row}) : res.status(404).json({error: 'Contato não encontrado.'});
}

export async function deleteLead(req, res){
  await q('delete from leads where id = $1', [req.params.id]);
  res.json({ok: true});
}

export async function exportLeads(req, res){
  const {rows} = await q('select created_at, name, email, phone, subject, status, message, notes, page from leads order by created_at desc');
  const cell = v => { let s = v instanceof Date ? v.toISOString() : String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const head = ['Data', 'Nome', 'E-mail', 'WhatsApp', 'Assunto', 'Situação', 'Mensagem', 'Anotações', 'Página'];
  const csv = '﻿' + [head, ...rows.map(r => [r.created_at, r.name, r.email, r.phone, r.subject, r.status, r.message, r.notes, r.page])].map(r => r.map(cell).join(';')).join('\r\n');
  res.set('Content-Type', 'text/csv; charset=utf-8').set('Content-Disposition', `attachment; filename="contatos-foton-${new Date().toISOString().slice(0, 10)}.csv"`).send(csv);
}
