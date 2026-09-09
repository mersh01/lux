export type BookedRange = { checkIn: string; checkOut: string };

export function todayStamp(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(stamp: string, days: number) {
  const [year, month, day] = stamp.split("-").map(Number);
  const next = new Date(year, month - 1, day + days);
  return todayStamp(next);
}

export function nightsBetween(checkIn: string, checkOut: string) {
  if (!checkIn || !checkOut || checkOut <= checkIn) return 0;
  let count = 0;
  for (let day = checkIn; day < checkOut; day = addDays(day, 1)) count += 1;
  return count;
}

export function blockedNights(ranges: BookedRange[]) {
  const blocked = new Set<string>();
  for (const range of ranges) {
    for (let day = range.checkIn; day < range.checkOut; day = addDays(day, 1)) {
      blocked.add(day);
    }
  }
  return blocked;
}

export function canCheckIn(day: string, blocked: Set<string>, today: string) {
  return day >= today && !blocked.has(day);
}

export function canCheckOut(day: string, checkIn: string, blocked: Set<string>) {
  if (!checkIn || day <= checkIn) return false;
  for (let night = checkIn; night < day; night = addDays(night, 1)) {
    if (blocked.has(night)) return false;
  }
  return true;
}

export function firstOpenNight(blocked: Set<string>, today: string, horizon = 180) {
  for (let offset = 0; offset < horizon; offset += 1) {
    const day = addDays(today, offset);
    if (!blocked.has(day)) return day;
  }
  return null;
}

export function stayIsOpen(checkIn: string, checkOut: string, ranges: BookedRange[], today = todayStamp()) {
  if (nightsBetween(checkIn, checkOut) < 1) return false;
  if (checkIn < today) return false;
  const blocked = blockedNights(ranges);
  return canCheckIn(checkIn, blocked, today) && canCheckOut(checkOut, checkIn, blocked);
}

export function roomIsBookable(
  room: { status: string; bookedRanges?: BookedRange[] },
  today = todayStamp(),
  horizon = 180,
) {
  if (room.status === "maintenance") return false;
  return firstOpenNight(blockedNights(room.bookedRanges ?? []), today, horizon) != null;
}
