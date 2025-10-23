import express, { Request, Response } from 'express';
import { MatchDatabase } from './db';
import { scrapeMatches } from './scrape';
import { buildICS } from './ics';
import { logger } from './logger';

const PORT = parseInt(process.env.PORT || '3000', 10);
const REFRESH_INTERVAL_MS = 10 * 60 * 1000;
const SOURCE_URL = 'https://tffistanbul.org/kulup/1863-bogazici-genclik-ve-spor/1307';

const app = express();
const db = new MatchDatabase();

let isRefreshing = false;

async function maybeRefresh(): Promise<void> {
  if (isRefreshing) {
    logger.info('Refresh already in progress, skipping');
    return;
  }

  const lastFetch = db.getMetaValue('last_fetch_at');
  const now = Date.now();

  if (lastFetch) {
    const lastFetchTime = new Date(lastFetch).getTime();
    if (now - lastFetchTime < REFRESH_INTERVAL_MS) {
      logger.debug('Cache is fresh, skipping refresh');
      return;
    }
  }

  isRefreshing = true;

  try {
    logger.info('Starting refresh');
    await scrapeAndUpsert();
    db.setMetaValue('last_fetch_at', new Date().toISOString());
    logger.info('Refresh completed successfully');
  } catch (error) {
    logger.error({ error }, 'Refresh failed');
  } finally {
    isRefreshing = false;
  }
}

async function scrapeAndUpsert(): Promise<void> {
  const matches = await scrapeMatches();

  for (const match of matches) {
    db.upsertMatch(match, SOURCE_URL);
  }

  logger.info(`Upserted ${matches.length} matches`);
}

app.get('/calendar.ics', async (req: Request, res: Response) => {
  try {
    await maybeRefresh();

    const matches = db.getAllMatches();
    const icsContent = buildICS(matches);

    res.set('Content-Type', 'text/calendar; charset=utf-8');
    res.set('Content-Disposition', 'inline; filename="bogazici-fixtures.ics"');
    res.send(icsContent);

    logger.info({ matchCount: matches.length }, 'Served calendar');
  } catch (error) {
    logger.error({ error }, 'Error serving calendar');
    res.status(500).send('Internal Server Error');
  }
});

app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

const server = app.listen(PORT, () => {
  logger.info(`Server listening on port ${PORT}`);
  logger.info(`Calendar endpoint: http://localhost:${PORT}/calendar.ics`);
  logger.info(`Health endpoint: http://localhost:${PORT}/health`);
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, closing server');
  server.close(() => {
    db.close();
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, closing server');
  server.close(() => {
    db.close();
    process.exit(0);
  });
});
