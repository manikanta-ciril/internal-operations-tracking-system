export async function loadNotificationFeed(request) {
  const [account, work] = await Promise.all([request('/notifications'), request('/work-inbox')]);
  const updates = work.notifications || [];
  return {
    notifications: [...account.notifications, ...updates]
      .sort((left, right) => Number(!!left.readAt)-Number(!!right.readAt) || new Date(right.createdAt)-new Date(left.createdAt)).slice(0, 100),
    unread: Number(account.unread) + updates.filter(item => !item.readAt).length,
  };
}

export async function markNotificationFeedRead(ids, request) {
  const account = ids.filter(id => typeof id === 'number');
  const work = ids.filter(id => typeof id === 'string' && id.startsWith('work:')).map(id => id.slice(5));
  if (account.length) await request('/notifications/read', {body: {ids: account}});
  if (work.length) await request('/work-inbox/notifications/read', {body: {ids: work}});
}
