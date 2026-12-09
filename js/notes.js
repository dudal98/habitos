// Avisos no canto da tela: o que mudou nos grupos e amizades desde a última atualização.
import { teamView, teamStreak, isEmoji } from './logic.js';
const CHEER = { '👏': 'mandou parabéns', '🔥': 'disse que você está voando', '💪': 'mandou força', '👉': 'cutucou você' };
const sum = m => Object.values(m?.progress ?? {}).reduce((a, b) => a + Number(b), 0);

// Compara dois retratos de `social_state`. Devolve [{ icon, who, name, text, to }]; os nomes ainda precisam de esc().
export function changes(a, b, today) {
  const me = b.me?.id, out = [];
  if (!me || a.me?.id !== me) return out;
  const k = c => [c.team, c.from, c.emoji, c.day].join('|'), had = new Set((a.cheers ?? []).map(k));
  for (const c of b.cheers ?? []) if (!had.has(k(c)) && isEmoji(c.emoji)) out.push({ icon: c.emoji, who: c.from, name: c.name, text: `${c.msg ? `“${c.msg}”` : CHEER[c.emoji] ?? 'reagiu a você'} em ${c.teamName}`, to: '#/grupo/' + c.team });
  for (const f of b.friends) {
    const old = a.friends.find(x => x.id === f.id);
    if (!f.accepted && !f.mine && !old) out.push({ icon: '👋', who: f.id, name: f.name, text: 'quer ser seu amigo no app', to: '#/amigos' });
    if (f.accepted && old && !old.accepted && old.mine) out.push({ icon: '🤝', who: f.id, name: f.name, text: 'aceitou seu pedido de amizade', to: '#/amigos' });
  }
  for (const t of b.teams) {
    const old = a.teams.find(x => x.id === t.id), to = '#/grupo/' + t.id;
    if (!t.joined) { if (!old) out.push({ icon: '✉️', who: t.owner, name: t.ownerName, text: `convidou você para ${t.name}`, to: '#/amigos' }); continue; }
    if (!old?.joined) continue;
    for (const m of t.members) {
      const o = old.members.find(x => x.id === m.id);
      if (m.id === me || !m.joined) continue;
      if (!o?.joined) { if (old.members.length) out.push({ icon: '👋', who: m.id, name: m.name, text: `entrou em ${t.name}`, to }); continue; }
      if (sum(m) <= sum(o)) continue;
      const of = x => teamView({ ...x, target: t.target, period: t.period }, today, me).rows.find(r => r.id === m.id)?.value ?? 0;
      const won = t.mode === 'each' && of(t) >= t.target && of(old) < t.target;
      out.push({ icon: won ? '🎉' : '✅', who: m.id, name: m.name, text: won ? `cumpriu a meta em ${t.name}` : `registrou progresso em ${t.name}`, to });
    }
    if (t.mode === 'each') {
      const n = teamStreak(t, today), p = teamStreak({ ...t, members: old.members }, today);
      const unit = { day: 'dias', week: 'semanas', month: 'meses' }[t.period];
      if (n?.now && p && !p.now && t.members.filter(m => m.joined).length > 1) out.push({ icon: '🔥', who: null, name: t.name, text: n.n > 1 ? `chegou a ${n.n} ${unit} em sequência` : 'cumpriu a meta com todo mundo', to });
    }
    if (t.mode === 'sum') {
      const n = teamView(t, today, me), p = teamView({ ...old, target: t.target, period: t.period, mode: 'sum' }, today, me);
      if (n.done && !p.done && n.mine === p.mine) out.push({ icon: '🎉', who: null, name: t.name, text: 'cumpriu a meta do grupo', to });
    }
  }
  return out;
}
