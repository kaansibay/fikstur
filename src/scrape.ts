import axios from 'axios';
import * as cheerio from 'cheerio';
import { parse, isValid } from 'date-fns';
import { logger } from './logger';
import { ParsedMatch } from './types';

const SOURCE_URL = 'https://tffistanbul.org/kulup/1863-bogazici-genclik-ve-spor/1307';
const STADIUM_TIME_REGEX = /^(?<stad>.+?)\s*-\s*(?<time>\d{2}:\d{2})$/;

export async function scrapeMatches(): Promise<ParsedMatch[]> {
  logger.info(`Fetching matches from ${SOURCE_URL}`);

  try {
    const response = await axios.get(SOURCE_URL, {
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    const $ = cheerio.load(response.data);
    const matches: ParsedMatch[] = [];

    $('table tbody tr').each((_, row) => {
      try {
        const $row = $(row);
        const cells = $row.find('td');

        if (cells.length < 5) {
          return;
        }

        const weekText = $(cells[0]).text().trim();
        const teamsText = $(cells[1]).text().trim();
        const dateText = $(cells[2]).text().trim();
        const locationText = $(cells[3]).text().trim();
        const scoreText = $(cells[4]).text().trim();

        if (dateText.toUpperCase().includes('TARİH BELİRLENMEDİ')) {
          logger.debug(`Skipping match with undetermined date: ${teamsText}`);
          return;
        }

        const weekMatch = weekText.match(/(\d+)/);
        if (!weekMatch) {
          logger.warn(`Could not parse week number from: ${weekText}`);
          return;
        }
        const weekNumber = parseInt(weekMatch[1], 10);

        const teamsParts = teamsText.split(/\s+vs\.?\s+/i);
        if (teamsParts.length !== 2) {
          logger.warn(`Could not parse teams from: ${teamsText}`);
          return;
        }
        const homeTeam = teamsParts[0].trim();
        const awayTeam = teamsParts[1].trim();

        const parsedDate = parseTurkishDate(dateText);
        if (!parsedDate) {
          logger.warn(`Could not parse date: ${dateText}`);
          return;
        }

        let stadium: string | null = null;
        let time: string | null = null;

        if (locationText) {
          const stadiumMatch = locationText.match(STADIUM_TIME_REGEX);
          if (stadiumMatch && stadiumMatch.groups) {
            stadium = stadiumMatch.groups.stad.trim();
            time = stadiumMatch.groups.time.trim();
          } else {
            stadium = locationText.trim();
          }
        }

        let score: string | null = null;
        if (scoreText && scoreText.match(/\d+\s*-\s*\d+/)) {
          score = scoreText.trim();
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const matchDate = new Date(parsedDate);
        matchDate.setHours(0, 0, 0, 0);

        const status: 'scheduled' | 'finished' | 'unknown' =
          matchDate < today ? 'finished' : 'scheduled';

        matches.push({
          home_team: homeTeam,
          away_team: awayTeam,
          week_number: weekNumber,
          date: parsedDate,
          time,
          stadium,
          score,
          status,
        });
      } catch (error) {
        logger.error({ error, row: $(row).text() }, 'Error parsing row');
      }
    });

    logger.info(`Scraped ${matches.length} matches`);
    return matches;
  } catch (error) {
    logger.error({ error }, 'Error scraping matches');
    throw error;
  }
}

function parseTurkishDate(dateText: string): string | null {
  const cleaned = dateText.trim();

  const formats = [
    'dd.MM.yyyy',
    'd.M.yyyy',
    'dd/MM/yyyy',
    'd/M/yyyy',
    'dd-MM-yyyy',
    'd-M-yyyy',
  ];

  for (const format of formats) {
    try {
      const date = parse(cleaned, format, new Date());
      if (isValid(date)) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      }
    } catch {
      continue;
    }
  }

  return null;
}
