export interface EventRecord {
  id: number;
  name: string;
  website?: string;
  count: number;
}

export interface RaceRecord {
  id: number;
  eventId: number;
  date: string;
  description: string;
  courseNumber?: string;
  conditions?: string;
  venue?: string;
  countryCode?: string;
  county?: string;
  area?: string;
  isGrandPrixRace?: boolean;
  courseTypeId?: number;
  distanceId?: number;
  distance?: string;
  courseId?: number;
  resultMeasurementUnitTypeId?: number;
  meetingId?: number | string | null;
  count: number;
}

export interface RunnerRecord {
  id: number;
  name: string;
  sex?: string;
  sexId?: number | string;
  dateOfBirth: string;
  isCurrentMember: boolean | number;
  count?: number;
}

export interface MeetingRecord {
  id: number;
  name: string;
  fromDate: string;
  toDate: string;
}

export interface MeetingReportRecord {
  id: number;
  report?: string | null;
  image?: string | null;
}

export interface MeetingDetailsResponse {
  meeting: MeetingReportRecord;
}

export interface MeetingReportGenerationResponse {
  success: boolean;
  content?: string;
  error?: string;
}

export interface WordPressMediaResponse {
  source_url: string;
}

export interface ResultRecord {
  id: number;
  eventId: number;
  raceId: number;
  runnerId?: number;
  runnerName?: string;
  eventName?: string;
  raceDescription?: string;
  position?: number;
  result?: string;
  info?: string;
  date: string;
  team?: number;
  courseId?: number;
  isGrandPrixResult?: boolean | number;
}

export interface RunnerOfMonthRecord {
  id?: number;
  winner_id?: number;
  runnerId?: number;
  name?: string;
  category?: string;
}

export interface MonthlyWinners {
  year: number;
  month: number;
  winners: RunnerOfMonthRecord[];
  girls?: number | RunnerOfMonthRecord;
  boys?: number | RunnerOfMonthRecord;
  women?: number | RunnerOfMonthRecord;
  men?: number | RunnerOfMonthRecord;
}

export interface AppUser {
  username: string;
  name: string;
  token: string;
}

export interface CountryRecord {
  code: string;
  name: string;
}

export interface VolunteerRoleRecord {
  id: number;
  role: string;
}

export interface VolunteerAssignment {
  meetingId: number;
  runnerId: number;
  volunteerRoleId: number;
}

export interface MeetingVolunteerRecord {
  runner_id: string;
  runner_name: string;
  volunteer_role_id: string;
  volunteer_role_name: string;
}
