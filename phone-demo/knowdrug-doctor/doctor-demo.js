/* Local browser fixtures for simulated phone authorization and invitation attribution. */
const DoctorDemo = (() => {
  const { primaryRep, secondaryRep, read, write, update, uid } = SaishengDemo;
  const contacts = {
    [primaryRep]: { masked: '138 •••• 0000', relay: '00000000001' },
    [secondaryRep]: { masked: '139 •••• 0113', relay: '00000000002' }
  };
  const exampleInvites = {
    'demo-representative': { repId: primaryRep, videoId: 'ready-' + primaryRep },
    'demo-second-representative': { repId: secondaryRep, videoId: 'ready-' + secondaryRep }
  };
  const entry = new URL(location.href);
  const token = entry.searchParams.get('invite');
  const sampleMode = entry.searchParams.get('demo') === '1' && !token;
  const storedInvitation = () => token && read('invitations', {})[token];
  const currentInvitation = () => {
    const value = storedInvitation() || exampleInvites[token];
    return value && Object.hasOwn(VideoDesk.representatives(), value.repId) ? value : null;
  };
  let invitation = currentInvitation();
  let accountId = read('active-doctor', '');
  const legacyAccountId = accountId;
  let selectedRep = '';

  const account = () => read('doctors', {})[accountId];
  const canUse = () => Boolean(account()?.phoneAuthorizedAt && account().enabled && !account().closedAt);
  const guestRepId = () => invitation?.repId || primaryRep;
  const representative = (id = canUse() ? selectedRep : guestRepId()) => ({
    ...contacts[id], ...VideoDesk.representatives()[id], id
  });
  const reps = () => (account()?.reps || []).map(representative).sort((a, b) =>
    (account().linkedAt?.[b.id] || '').localeCompare(account().linkedAt?.[a.id] || ''));
  const notice = () => token && !currentInvitation() ? '邀请链接已失效，请联系代表重新发送。' : '';

  function applyInvitation() {
    if (!canUse()) return '';
    const targeted = invitation?.repId;
    const current = account();
    const ids = targeted ? [targeted] : sampleMode ? Object.keys(contacts) : [primaryRep];
    const newLinks = current.reps.length && !targeted && !sampleMode ? [] : ids.filter(id => !current.reps.includes(id));
    if (newLinks.length) {
      const now = new Date().toISOString();
      update('doctors', {}, doctors => ({
        ...doctors, [accountId]: {
          ...doctors[accountId], reps: [...current.reps, ...newLinks],
          linkedAt: { ...current.linkedAt, ...Object.fromEntries(newLinks.map(id => [id, now])) }
        }
      }));
    }
    if (targeted && storedInvitation() && !storedInvitation().doctorId) {
      update('invitations', {}, links => ({ ...links, [token]: { ...links[token], doctorId: accountId } }));
      if (invitation.note && !read('notes', {})[targeted]?.[accountId]) {
        update('notes', {}, notes => ({ ...notes, [targeted]: { ...notes[targeted], [accountId]: invitation.note } }));
      }
    }
    selectedRep = targeted || reps()[0]?.id || '';
    if (token || sampleMode) {
      const url = new URL(location.href);
      url.searchParams.delete('invite');
      url.searchParams.delete('demo');
      history.replaceState(history.state, '', url);
    }
    const videoId = invitation?.videoId || '';
    invitation = null;
    return videoId;
  }

  function authorizePhone(phone) {
    if (!/^1[0-9]{10}$/.test(phone)) throw new Error('请输入 11 位手机号。');
    invitation = currentInvitation();
    if (token && !invitation) throw new Error('邀请链接已失效，请使用代表发来的新链接。');
    const doctors = read('doctors', {});
    const matched = Object.values(doctors).find(item => !item.closedAt && (item.phone || item.mobile) === phone);
    const legacy = doctors[legacyAccountId];
    const existing = matched || (legacy && !legacy.closedAt && !legacy.phoneAuthorizedAt && !legacy.phone && !legacy.mobile ? legacy : null);
    if (existing && !existing.enabled) throw new Error('账号已停用，请联系工作人员。');
    const now = new Date().toISOString();
    const id = existing?.id || 'DR-' + uid().slice(0, 16).toUpperCase();
    update('doctors', {}, latest => ({
      ...latest, [id]: {
        ...(existing || { id, created: now, enabled: true, reps: [], linkedAt: {}, registrationSource: invitation ? 'invite' : 'demo',
          ...(invitation ? { registrationRepId: invitation.repId } : {}) }),
        phone, phoneAuthorizedAt: now
      }
    }));
    accountId = id;
    write('active-doctor', id);
    return applyInvitation();
  }

  function select(id) {
    if (!canUse() || !account()?.reps.includes(id)) return false;
    selectedRep = id;
    return true;
  }

  function videos() {
    const allowed = canUse();
    if (allowed && !selectedRep) return [];
    const available = VideoDesk.videos(allowed ? selectedRep : guestRepId());
    const items = allowed ? available : available.filter(video => video.isIntroduction).slice(0, 1);
    return items.map(video => ({
      ...video.clip, title: allowed ? video.title : '代表自我介绍',
      filingNumber: video.type === 'interaction' ? video.filingNumber : '', contactAt: video.contactAt
    }));
  }

  function track(type, details = {}) {
    if (!canUse() || !selectedRep) return;
    const event = { doctorId: accountId, repId: selectedRep, at: new Date().toISOString(), type, ...details };
    try { update('events', [], events => [...events, event]); } catch { /* Playback is still available. */ }
  }

  function closeAccount(history) {
    const doctor = account();
    if (doctor) {
      write('history:' + accountId, history);
      update('doctors', {}, doctors => ({ ...doctors, [accountId]: { ...doctor, closedAt: new Date().toISOString() } }));
    }
    write('active-doctor', '');
    accountId = '';
    selectedRep = '';
  }

  return { account, legacyAccountId, representative, reps, canUse, applyInvitation, authorizePhone, select, videos, track, closeAccount, notice };
})();
