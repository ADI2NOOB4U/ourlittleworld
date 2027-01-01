import { findPublishedWebsiteBySlug, findWebsiteByOwner } from '../models/websiteModel.js';
import {
  recordInsightEvent,
  recordReaction,
  createReply,
  getWebsiteInsightsSummary,
  deleteReplyById,
} from '../models/insightsModel.js';

function isMissingMigration(err) {
  return err?.code === 'ER_NO_SUCH_TABLE' || err?.code === 'ER_BAD_FIELD_ERROR';
}

export async function submitPublicEvent(req, res, next) {
  try {
    const website = await findPublishedWebsiteBySlug(req.params.slug);
    if (!website) return res.status(404).json({ error: 'PUBLIC_WEBSITE_NOT_FOUND', message: 'Website not found' });
    if (website.published_config?.insights?.enabled === false) {
      return res.status(200).json({ recorded: false, disabled: true });
    }
    const { eventType, pageId } = req.body || {};
    const saved = await recordInsightEvent({ websiteId: website.id, eventType, pageId });
    return res.status(201).json({ recorded: true, event: saved });
  } catch (err) {
    if (isMissingMigration(err)) {
      return res.status(503).json({ error: 'MIGRATION_PENDING', message: 'Insights tables are pending migration 018.' });
    }
    return next(err);
  }
}

export async function submitPublicReaction(req, res, next) {
  try {
    const website = await findPublishedWebsiteBySlug(req.params.slug);
    if (!website) return res.status(404).json({ error: 'PUBLIC_WEBSITE_NOT_FOUND', message: 'Website not found' });
    if (website.published_config?.insights?.reactionsEnabled === false) {
      return res.status(403).json({ error: 'REACTIONS_DISABLED', message: 'Reactions are disabled for this website.' });
    }
    const { reaction } = req.body || {};
    const saved = await recordReaction({ websiteId: website.id, reactionKey: reaction });
    return res.status(201).json({ recorded: true, reaction: saved });
  } catch (err) {
    if (isMissingMigration(err)) {
      return res.status(503).json({ error: 'MIGRATION_PENDING', message: 'Insights tables are pending migration 018.' });
    }
    return next(err);
  }
}

export async function submitPublicReply(req, res, next) {
  try {
    const website = await findPublishedWebsiteBySlug(req.params.slug);
    if (!website) return res.status(404).json({ error: 'PUBLIC_WEBSITE_NOT_FOUND', message: 'Website not found' });
    if (website.published_config?.insights?.repliesEnabled === false) {
      return res.status(403).json({ error: 'REPLIES_DISABLED', message: 'Private replies are disabled for this website.' });
    }
    const { senderName, message } = req.body || {};
    const saved = await createReply({ websiteId: website.id, senderName, message });
    return res.status(201).json({ recorded: true, replyId: saved.id });
  } catch (err) {
    if (isMissingMigration(err)) {
      return res.status(503).json({ error: 'MIGRATION_PENDING', message: 'Insights tables are pending migration 018.' });
    }
    return next(err);
  }
}

export async function getOwnerInsights(req, res, next) {
  try {
    const website = await findWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return res.status(404).json({ error: 'WEBSITE_NOT_FOUND', message: 'Website not found' });
    const summary = await getWebsiteInsightsSummary({ websiteId: website.id });
    return res.json({ insights: summary });
  } catch (err) {
    if (isMissingMigration(err)) {
      return res.status(503).json({ error: 'MIGRATION_PENDING', message: 'Insights tables are pending migration 018.' });
    }
    return next(err);
  }
}

export async function deleteOwnerReply(req, res, next) {
  try {
    const website = await findWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return res.status(404).json({ error: 'WEBSITE_NOT_FOUND', message: 'Website not found' });
    const deleted = await deleteReplyById({ websiteId: website.id, replyId: req.params.replyId });
    if (!deleted) return res.status(404).json({ error: 'REPLY_NOT_FOUND', message: 'Reply not found' });
    return res.status(204).end();
  } catch (err) {
    if (isMissingMigration(err)) {
      return res.status(503).json({ error: 'MIGRATION_PENDING', message: 'Insights tables are pending migration 018.' });
    }
    return next(err);
  }
}
