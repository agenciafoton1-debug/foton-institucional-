// Formulário de contato: valida, barra robôs, salva no banco e avisa por e-mail (se configurado).
import crypto from 'node:crypto';
import {sendMail, recipients, mailReady} from './mail.mjs';
import {q, one} from './db.mjs';
import {rateLimit} from './auth.mjs';

const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const escH = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const waNum = p => { let n = String(p || '').replace(/\D/g, ''); if (n.length >= 10 && n.length <= 11) n = '55' + n; return n.length >= 12 ? n : ''; };

// e-mail de aviso de contato novo (para todos de LEAD_NOTIFY_TO)
export function leadEmail(lead){
  const site = (process.env.SITE_URL || '').replace(/\/$/, '');
  const ficha = `${site}/admin/#/leads/${lead.id}`, wa = waNum(lead.phone), first = String(lead.name).split(' ')[0];
  const waLink = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(`Olá, ${first}! Aqui é da Fóton Publicidade, recebemos sua mensagem pelo site.`)}` : '';
  const when = new Date().toLocaleString('pt-BR', {timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short'});
  const rows = [['Nome', escH(lead.name)], ['WhatsApp', lead.phone ? escH(lead.phone) : '<span style="color:#8a93ad">não informou</span>'], ['E-mail', `<a href="mailto:${escH(lead.email)}" style="color:#3568fe">${escH(lead.email)}</a>`], ['Assunto', escH(lead.subject || '-')], ['Plano', escH(lead.plan || '-')], ['Recebido', when], ['Página', escH(lead.page || '-')]];
  const btn = (href, label, bg) => `<a href="${href}" style="display:inline-block;background:${bg};color:#fff;text-decoration:none;font-weight:600;padding:12px 18px;border-radius:10px;margin:0 8px 8px 0">${label}</a>`;
  const html = `<!doctype html><html><body style="margin:0;background:#f2f4fa;font-family:Arial,Helvetica,sans-serif;color:#141a36">
<div style="max-width:560px;margin:0 auto;padding:24px 14px">
<div style="background:#050817;border-radius:14px 14px 0 0;padding:18px 22px"><span style="color:#fff;font-weight:700;font-size:18px">Fóton</span> <span style="color:#a3aec9;font-size:13px">· novo contato pelo site</span></div>
<div style="background:#fff;border-radius:0 0 14px 14px;padding:22px;border:1px solid #e3e7f2;border-top:0">
<h1 style="margin:0 0 6px;font-size:20px">${escH(lead.name)} quer falar com a Fóton</h1>
<p style="margin:0 0 16px;color:#5b6483">Responda rápido: quem chama primeiro costuma fechar.</p>
<table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:14px">${rows.map(([k, v]) => `<tr><td style="padding:6px 0;color:#5b6483;width:90px;vertical-align:top">${k}</td><td style="padding:6px 0">${v}</td></tr>`).join('')}</table>
<div style="white-space:pre-wrap;background:#f6f7fb;border:1px solid #e3e7f2;border-radius:10px;padding:12px 14px;font-size:14px;margin-bottom:18px">${escH(lead.message)}</div>
${waLink ? btn(waLink, 'Responder no WhatsApp', '#1fa855') : ''}${btn(ficha, 'Abrir ficha no CRM', '#3568fe')}
<p style="margin:14px 0 0;font-size:12px;color:#8a93ad">Ao responder este e-mail, a resposta vai direto para ${escH(lead.email)}. Registre a conversa na ficha para todos verem.</p>
</div></div></body></html>`;
  const text = `Novo contato pelo site\n\nNome: ${lead.name}\nWhatsApp: ${lead.phone || '-'}\nE-mail: ${lead.email}\nAssunto: ${lead.subject || '-'}\nPlano: ${lead.plan || '-'}\nRecebido: ${when}\n\n${lead.message}\n\n${waLink ? 'Responder no WhatsApp: ' + waLink + '\n' : ''}Abrir ficha no CRM: ${ficha}`;
  return {subject: `Novo contato: ${lead.name}${lead.subject ? ' · ' + lead.subject : ''}`, text, html, replyTo: lead.email};
}

// avisa a equipe e deixa registrado na ficha se o aviso saiu ou falhou
async function notify(lead){
  if (!mailReady()) return;
  const to = recipients();
  try {
    await sendMail({to, ...leadEmail(lead)});
    await q(`insert into lead_activities (lead_id, kind, body) values ($1, 'sistema', $2)`, [lead.id, `Aviso por e-mail enviado para ${to.join(', ')}`]);
  } catch (e) {
    console.error('Aviso de lead por e-mail falhou:', e.message);
    await q(`insert into lead_activities (lead_id, kind, body) values ($1, 'sistema', $2)`, [lead.id, 'Aviso por e-mail falhou: ' + e.message.slice(0, 200)]).catch(() => {});
  }
}

export async function createLead(req, res){
  const b = req.body || {};
  // campo invisível preenchido = robô; respondemos "ok" para ele não insistir
  if (b.website) return res.json({ok: true});
  // formulário enviado rápido demais depois de abrir a página também é robô.
  // el = milissegundos medidos no próprio navegador (não depende do relógio do celular bater com o do servidor)
  if (b.el != null ? Number(b.el) < 2500 : b.t && Date.now() - Number(b.t) < 2500) return res.json({ok: true});
  if (!rateLimit('lead:' + req.ip, 5, 10 * 60_000)) return res.status(429).json({error: 'Recebemos várias mensagens seguidas. Tente de novo em alguns minutos ou chame no WhatsApp.'});
  const lead = {name: clip(b.nome, 120), email: clip(b.email, 200).toLowerCase(), phone: clip(b.tel, 40), subject: clip(b.assunto, 120), message: clip(b.msg, 5000), page: clip(b.page, 300)};
  // "Falar com a Fóton": só o nome e o interesse; a conversa continua no WhatsApp com a mensagem pronta
  const conversa = b.canal === 'conversa';
  if (conversa) {
    if (!lead.name) return res.status(400).json({error: 'Preencha seu nome.'});
    if (lead.email && !EMAIL.test(lead.email)) return res.status(400).json({error: 'E-mail inválido.'});
  } else if (!lead.name || !EMAIL.test(lead.email) || !lead.message) return res.status(400).json({error: 'Preencha nome, e-mail válido e mensagem.'});
  const ipHash = crypto.createHash('sha256').update((process.env.SESSION_SECRET || 'foton') + req.ip).digest('hex').slice(0, 16);
  const plan = (lead.subject.match(/^Plano (.+)$/) || [])[1] || '';
  const row = await one(`insert into leads (name, email, phone, subject, message, page, ip_hash, user_agent, plan, source) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'site') returning id`,
    [lead.name, lead.email, lead.phone, lead.subject, lead.message, lead.page, ipHash, clip(req.get('user-agent'), 300), plan]);
  notify({...lead, plan, id: row.id}).catch(e => console.error('Aviso de lead:', e.message));
  res.status(201).json({ok: true});
}

// ---------- painel (CRM) ----------
export const STAGES = ['novo', 'em_contato', 'proposta', 'negociacao', 'cliente', 'perdido'];
const STAGE_NAME = {novo: 'Novo', em_contato: 'Em conversa', proposta: 'Proposta enviada', negociacao: 'Negociando', cliente: 'Virou cliente', perdido: 'Perdido'};
const KINDS = ['nota', 'ligacao', 'whatsapp', 'email', 'reuniao'];
const SOURCES = ['site', 'whatsapp', 'instagram', 'indicacao', 'telefone', 'google', 'outro'];
const COLS = `l.id, l.name, l.email, l.phone, l.subject, l.message, l.page, l.status, l.notes, l.source, l.plan, l.value_cents, l.next_action, l.next_at,
  l.lost_reason, l.owner_id, u.name owner_name, l.stage_at, l.created_at, l.updated_at,
  (select max(a.created_at) from lead_activities a where a.lead_id = l.id) last_activity_at`;
const FROM = 'from leads l left join users u on u.id = l.owner_id';
const getLead = id => one(`select ${COLS} ${FROM} where l.id = $1`, [id]);
const addActivity = (leadId, userId, kind, body) => q('insert into lead_activities (lead_id, user_id, kind, body) values ($1, $2, $3, $4)', [leadId, userId, kind, body]);
// "R$ 1.497,50" / "1497.5" / 1497 -> centavos
const cents = v => {
  if (v === '' || v == null) return null;
  if (typeof v === 'number') return Math.round(v * 100);
  let t = String(v).replace(/[^\d,.]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/\.\d{3}$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t); return Number.isFinite(n) && t ? Math.round(n * 100) : null;
};
const when = v => { if (!v) return null; const d = new Date(v); return isNaN(d) ? undefined : d; };

export async function listLeads(req, res){
  const {status, q: term, due, owner} = req.query, where = [], args = [];
  if (STAGES.includes(status)) { args.push(status); where.push(`l.status = $${args.length}`); }
  if (term) { args.push('%' + term + '%'); where.push(`(l.name ilike $${args.length} or l.email ilike $${args.length} or l.phone ilike $${args.length} or l.message ilike $${args.length} or l.notes ilike $${args.length})`); }
  if (due === 'hoje') where.push(`l.next_at < (date_trunc('day', now() at time zone 'America/Sao_Paulo') + interval '1 day') at time zone 'America/Sao_Paulo' and l.status not in ('cliente', 'perdido')`);
  if (owner === 'eu') { args.push(req.user.id); where.push(`l.owner_id = $${args.length}`); }
  const {rows} = await q(`select ${COLS} ${FROM} ${where.length ? 'where ' + where.join(' and ') : ''} order by ${due ? 'l.next_at asc' : 'l.created_at desc'} limit 1000`, args);
  res.json({leads: rows});
}

export async function getLeadFull(req, res){
  const lead = await getLead(req.params.id);
  if (!lead) return res.status(404).json({error: 'Contato não encontrado.'});
  const {rows} = await q(`select a.id, a.kind, a.body, a.created_at, u.name user_name from lead_activities a left join users u on u.id = a.user_id where a.lead_id = $1 order by a.created_at desc, a.id desc`, [lead.id]);
  res.json({lead, activities: rows});
}

// contato cadastrado à mão (veio por WhatsApp, indicação, Instagram...)
export async function createLeadManual(req, res){
  const b = req.body || {};
  const l = {name: clip(b.name, 120), email: clip(b.email, 200).toLowerCase(), phone: clip(b.phone, 40), message: clip(b.message, 5000),
    source: SOURCES.includes(b.source) ? b.source : 'outro', plan: clip(b.plan, 60), value_cents: cents(b.value)};
  if (!l.name) return res.status(400).json({error: 'Preencha o nome.'});
  if (!l.email && !l.phone) return res.status(400).json({error: 'Preencha o WhatsApp ou o e-mail.'});
  if (l.email && !EMAIL.test(l.email)) return res.status(400).json({error: 'E-mail inválido.'});
  const row = await one(`insert into leads (name, email, phone, message, source, plan, value_cents, owner_id, subject) values ($1,$2,$3,$4,$5,$6,$7,$8,'') returning id`,
    [l.name, l.email, l.phone, l.message, l.source, l.plan, l.value_cents, req.user.id]);
  await addActivity(row.id, req.user.id, 'sistema', 'Contato cadastrado no painel');
  res.status(201).json({lead: await getLead(row.id)});
}

export async function updateLead(req, res){
  const b = req.body || {};
  const old = await one('select * from leads where id = $1', [req.params.id]);
  if (!old) return res.status(404).json({error: 'Contato não encontrado.'});
  if (b.status != null && !STAGES.includes(b.status)) return res.status(400).json({error: 'Etapa inválida.'});
  const set = {}, put = (k, v) => { if (v !== undefined) set[k] = v; };
  put('status', b.status ?? undefined);
  put('notes', b.notes != null ? clip(b.notes, 5000) : undefined);
  put('name', b.name != null ? clip(b.name, 120) || undefined : undefined);
  put('phone', b.phone != null ? clip(b.phone, 40) : undefined);
  if (b.email != null) { const e = clip(b.email, 200).toLowerCase(); if (e && !EMAIL.test(e)) return res.status(400).json({error: 'E-mail inválido.'}); set.email = e; }
  put('source', SOURCES.includes(b.source) ? b.source : undefined);
  put('plan', b.plan != null ? clip(b.plan, 60) : undefined);
  if ('value' in b) set.value_cents = cents(b.value);
  put('next_action', b.next_action != null ? clip(b.next_action, 200) : undefined);
  if ('next_at' in b) { const d = when(b.next_at); if (d === undefined) return res.status(400).json({error: 'Data do retorno inválida.'}); set.next_at = d; }
  put('lost_reason', b.lost_reason != null ? clip(b.lost_reason, 200) : undefined);
  if ('owner_id' in b) set.owner_id = b.owner_id ? Number(b.owner_id) || null : null;
  const stageChanged = set.status && set.status !== old.status;
  if (stageChanged && set.status === 'perdido' && !(set.lost_reason ?? old.lost_reason)) return res.status(400).json({error: 'Diga o motivo da perda (ajuda a entender o que melhorar).'});
  const keys = Object.keys(set);
  if (keys.length) await q(`update leads set ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')}${stageChanged ? ', stage_at = now()' : ''}, updated_at = now() where id = $${keys.length + 1}`, [...keys.map(k => set[k]), old.id]);
  if (stageChanged) await addActivity(old.id, req.user.id, 'etapa', `${STAGE_NAME[old.status] || old.status} → ${STAGE_NAME[set.status]}${set.status === 'perdido' ? ': ' + (set.lost_reason ?? old.lost_reason) : ''}`);
  res.json({lead: await getLead(old.id)});
}

// registrar uma interação (ligação, mensagem, reunião, nota) e, se quiser, o próximo passo
export async function addLeadActivity(req, res){
  const b = req.body || {};
  const lead = await one('select id from leads where id = $1', [req.params.id]);
  if (!lead) return res.status(404).json({error: 'Contato não encontrado.'});
  const kind = KINDS.includes(b.kind) ? b.kind : 'nota', body = clip(b.body, 5000);
  if (!body) return res.status(400).json({error: 'Escreva o que aconteceu.'});
  await addActivity(lead.id, req.user.id, kind, body);
  if ('next_at' in b || 'next_action' in b) {
    const d = when(b.next_at); if (d === undefined) return res.status(400).json({error: 'Data do retorno inválida.'});
    await q('update leads set next_action = $1, next_at = $2, updated_at = now() where id = $3', [clip(b.next_action, 200), d, lead.id]);
  } else await q('update leads set updated_at = now() where id = $1', [lead.id]);
  // primeiro contato feito: sai de "Novo" sozinho
  await q(`update leads set status = 'em_contato', stage_at = now() where id = $1 and status = 'novo' and $2 <> 'nota'`, [lead.id, kind]);
  req.params.id = lead.id;
  return getLeadFull(req, res);
}

export async function deleteActivity(req, res){
  await q(`delete from lead_activities where id = $1 and lead_id = $2 and kind not in ('etapa', 'sistema')`, [req.params.aid, req.params.id]);
  res.json({ok: true});
}

export async function deleteLead(req, res){
  await q('delete from leads where id = $1', [req.params.id]);
  res.json({ok: true});
}

// resumo do funil para o início do painel
export async function crmSummary(){
  const stages = (await q(`select status, count(*)::int n, coalesce(sum(value_cents), 0)::bigint total from leads group by status`)).rows;
  const due = (await q(`select ${COLS} ${FROM} where l.next_at < (date_trunc('day', now() at time zone 'America/Sao_Paulo') + interval '1 day') at time zone 'America/Sao_Paulo' and l.status not in ('cliente', 'perdido') order by l.next_at limit 20`)).rows;
  const noNext = (await one(`select count(*)::int n from leads where next_at is null and status in ('em_contato', 'proposta', 'negociacao')`)).n;
  return {stages: stages.map(s => ({...s, total: Number(s.total)})), due, noNext};
}

export async function exportLeads(req, res){
  const {rows} = await q(`select l.created_at, l.name, l.email, l.phone, l.subject, l.status, l.source, l.plan, l.value_cents, l.next_action, l.next_at, u.name owner, l.lost_reason, l.message, l.notes, l.page ${FROM} order by l.created_at desc`);
  const cell = v => { let s = v instanceof Date ? v.toISOString() : String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const head = ['Data', 'Nome', 'E-mail', 'WhatsApp', 'Assunto', 'Etapa', 'Origem', 'Plano', 'Valor (R$)', 'Próximo passo', 'Retorno em', 'Responsável', 'Motivo da perda', 'Mensagem', 'Anotações', 'Página'];
  const csv = '﻿' + [head, ...rows.map(r => [r.created_at, r.name, r.email, r.phone, r.subject, STAGE_NAME[r.status] || r.status, r.source, r.plan, r.value_cents == null ? '' : (r.value_cents / 100).toFixed(2).replace('.', ','), r.next_action, r.next_at, r.owner, r.lost_reason, r.message, r.notes, r.page])].map(r => r.map(cell).join(';')).join('\r\n');
  res.set('Content-Type', 'text/csv; charset=utf-8').set('Content-Disposition', `attachment; filename="contatos-foton-${new Date().toISOString().slice(0, 10)}.csv"`).send(csv);
}
