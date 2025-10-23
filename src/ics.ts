import ical, { ICalCalendar } from 'ical-generator';
import { toZonedTime, fromZonedTime } from 'date-fns-tz';
import { addMinutes } from 'date-fns';
import { Match } from './types';
import { toTurkishTitleCase } from './titleCase';

const TIMEZONE = 'Europe/Istanbul';
const MATCH_DURATION_MINUTES = 90;

export function buildICS(matches: Match[]): string {
  const calendar: ICalCalendar = ical({
    name: 'Boğaziçi Gençlik ve Spor Fikstür',
    prodId: {
      company: 'Kaan',
      product: 'TFF Istanbul Fixture',
      language: 'TR',
    },
    timezone: TIMEZONE,
  });

  for (const match of matches) {
    createEvent(calendar, match);
  }

  return calendar.toString();
}

function createEvent(calendar: ICalCalendar, match: Match): void {
  const summary = `${toTurkishTitleCase(match.home_team)} vs ${toTurkishTitleCase(match.away_team)}`;

  let description = `${match.week_number}. HAFTA`;

  if (match.score && match.status === 'finished') {
    description += ` • Skor: ${match.score}`;
  }

  description += ` • Kaynak: ${match.source_url}`;

  const event = calendar.createEvent({
    id: match.id,
    summary,
    description,
    start: getStartDate(match),
    end: getEndDate(match),
  });

  if (match.stadium) {
    event.location(match.stadium);
  }

  if (!match.time) {
    event.allDay(true);
  }
}

function getStartDate(match: Match): Date {
  if (!match.time) {
    return new Date(match.date);
  }

  const [hours, minutes] = match.time.split(':').map(Number);
  const dateString = `${match.date}T${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`;

  const localDate = new Date(dateString);

  return fromZonedTime(localDate, TIMEZONE);
}

function getEndDate(match: Match): Date {
  if (!match.time) {
    return new Date(match.date);
  }

  const startDate = getStartDate(match);
  return addMinutes(startDate, MATCH_DURATION_MINUTES);
}
