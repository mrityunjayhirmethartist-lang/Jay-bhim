import { Hono } from 'hono';
import { AppHonoEnv } from '../types';
import {
  dbGetNotificationById,
  dbListNotificationsForUser,
  dbSaveNotification
} from '../db/neon';
import { getAuthenticatedUser } from '../middleware/auth';

export const notificationRoutes = new Hono<AppHonoEnv>();

notificationRoutes.get('/api/notifications', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const now = Date.now();
  const all = await dbListNotificationsForUser(sql, user.id);
  const activeNotifications = all.filter((n) => !n.dismissed_at && (!n.expires_at || n.expires_at > now));
  const unreadCount = activeNotifications.filter((n) => !n.read_at).length;

  return c.json({
    notifications: activeNotifications,
    unreadCount
  });
});

notificationRoutes.post('/api/notifications/:id/dismiss', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const notif = await dbGetNotificationById(sql, c.req.param('id'));
  if (!notif || notif.recipient_user_id !== user.id) {
    return c.json({ error: 'Notification not found.' }, 404);
  }
  notif.dismissed_at = new Date().toISOString();
  notif.read_at = notif.read_at || notif.dismissed_at;
  await dbSaveNotification(sql, notif);
  return c.json({ success: true });
});

notificationRoutes.post('/api/notifications/:id/read', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const notif = await dbGetNotificationById(sql, c.req.param('id'));
  if (!notif || notif.recipient_user_id !== user.id) {
    return c.json({ error: 'Notification not found.' }, 404);
  }
  notif.read_at = notif.read_at || new Date().toISOString();
  await dbSaveNotification(sql, notif);
  return c.json({ success: true });
});
