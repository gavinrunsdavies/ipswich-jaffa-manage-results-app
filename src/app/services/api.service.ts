import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import {
  EventRecord,
  MeetingDetailsResponse,
  MeetingRecord,
  MeetingVolunteerRecord,
  MeetingReportGenerationResponse,
  MonthlyWinners,
  RaceRecord,
  ResultRecord,
  RunnerRecord,
  VolunteerAssignment,
  VolunteerRoleRecord,
  WordPressMediaResponse
} from '../models';
import { normalizeRace, type ApiRaceRecord } from '../results-utils';

export const WORDPRESS_API_ROOT = 'https://www.ipswichjaffa.org.uk/wp-json/';
export const WORDPRESS_MEDIA_API_URL = `${WORDPRESS_API_ROOT}wp/v2/media`;
export const API_BASE_URL = `${WORDPRESS_API_ROOT}ipswich-jaffa-api/`;

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly apiUrl = `${API_BASE_URL}v2/`;
  private readonly apiV3Url = `${API_BASE_URL}v3/`;

  constructor(private readonly http: HttpClient) {}

  getEvents(): Observable<EventRecord[]> { return this.http.get<EventRecord[]>(`${this.apiUrl}events`); }
  getRaces(eventId: number): Observable<RaceRecord[]> {
    return this.http.get<ApiRaceRecord[]>(`${this.apiUrl}events/${eventId}/races`).pipe(
      map(races => races.map(normalizeRace))
    );
  }
  getDistances(): Observable<Array<{ id: number; text: string }>> { return this.http.get<Array<{ id: number; text: string }>>(`${this.apiUrl}distances`); }
  getCourseTypes(): Observable<Array<{ id: number; description: string }>> { return this.http.get<Array<{ id: number; description: string }>>(`${this.apiUrl}coursetypes`); }
  getRunners(): Observable<RunnerRecord[]> { return this.http.get<RunnerRecord[]>(`${this.apiUrl}runners`); }
  getGenders(): Observable<Array<{ id: number | string; description: string }>> {
    return this.http.get<Array<{ id: number | string; sex: string }>>(`${this.apiUrl}genders`).pipe(
      map(genders => genders.map(({ id, sex }) => ({ id, description: sex })))
    );
  }
  getResults(eventId?: number, from?: string, to?: string, limit?: number): Observable<ResultRecord[]> {
    const params = new URLSearchParams();
    if (eventId && eventId > 0) params.set('eventId', String(eventId));
    if (from) params.set('fromDate', from);
    if (to) params.set('toDate', to);
    if (limit && limit > 0) params.set('numberOfResults', String(limit));
    const query = params.size ? `?${params.toString()}` : '';
    return this.http.get<ResultRecord[]>(`${this.apiUrl}results${query}`);
  }
  getMeetings(eventId: number): Observable<MeetingRecord[]> { return this.http.get<MeetingRecord[]>(`${this.apiUrl}events/${eventId}/meetings`); }
  getMeetingDetails(meetingId: number): Observable<MeetingDetailsResponse> {
    return this.http.get<MeetingDetailsResponse>(`${this.apiUrl}meetings/${meetingId}`);
  }
  generateMeetingReport(meetingId: number): Observable<MeetingReportGenerationResponse> {
    return this.http.post<MeetingReportGenerationResponse>(`${this.apiUrl}meetings/${meetingId}/report/generate`, {});
  }
  saveMeetingReport(meetingId: number, report: { report?: string; featuredImage?: string }): Observable<MeetingDetailsResponse> {
    return this.http.post<MeetingDetailsResponse>(`${this.apiUrl}meetings/${meetingId}/report`, report);
  }
  getMeetingRaces(eventId: number, meetingId: number): Observable<RaceRecord[]> {
    return this.http.get<ApiRaceRecord[]>(`${this.apiUrl}events/${eventId}/meetings/${meetingId}/races`).pipe(
      map(races => races.map(normalizeRace))
    );
  }
  getRunnerWinners(): Observable<MonthlyWinners[]> { return this.http.get<MonthlyWinners[]>(`${this.apiV3Url}runnerofthemonth/winners`); }
  getLocal<T>(path: string): Observable<T> { return this.http.get<T>(path); }

  saveEvent(event: Partial<EventRecord>): Observable<EventRecord> { return this.http.post<EventRecord>(`${this.apiUrl}events`, { event }); }
  mergeEvents(fromEventId: number, toEventId: number): Observable<unknown> { return this.http.post(`${this.apiUrl}events/merge`, { fromEventId, toEventId }); }
  deleteEvent(id: number): Observable<unknown> { return this.http.delete(`${this.apiUrl}events/${id}`); }
  updateEvent(id: number, field: string, value: unknown): Observable<unknown> { return this.http.patch(`${this.apiUrl}events/${id}`, { field, value }); }

  saveRace(race: Partial<RaceRecord>): Observable<RaceRecord> {
    return this.http.post<ApiRaceRecord>(`${this.apiUrl}races`, { race }).pipe(
      map(normalizeRace)
    );
  }
  deleteRace(eventId: number, raceId: number): Observable<unknown> { return this.http.delete(`${this.apiUrl}events/${eventId}/race/${raceId}`); }
  updateRace(id: number, field: string, value: unknown): Observable<unknown> { return this.http.patch(`${this.apiUrl}races/${id}`, { field, value }); }

  saveRunner(runner: Partial<RunnerRecord>): Observable<RunnerRecord> { return this.http.post<RunnerRecord>(`${this.apiUrl}runners`, { runner }); }
  deleteRunner(id: number): Observable<unknown> { return this.http.delete(`${this.apiUrl}runners/${id}`); }
  updateRunner(id: number, field: string, value: unknown): Observable<unknown> { return this.http.patch(`${this.apiUrl}runners/${id}`, { field, value }); }

  saveMeeting(eventId: number, meeting: Partial<MeetingRecord>): Observable<MeetingRecord[]> { return this.http.post<MeetingRecord[]>(`${this.apiUrl}events/${eventId}/meetings`, { meeting }); }
  deleteMeeting(eventId: number, meetingId: number): Observable<unknown> { return this.http.delete(`${this.apiUrl}events/${eventId}/meetings/${meetingId}`); }
  updateMeeting(eventId: number, meetingId: number, field: string, value: unknown): Observable<unknown> {
    return this.http.patch(`${this.apiUrl}events/${eventId}/meetings/${meetingId}`, { field, value });
  }
  uploadWordPressMedia(file: File): Observable<WordPressMediaResponse> {
    const filename = file.name.replace(/["\\\r\n]/g, '_');
    return this.http.post<WordPressMediaResponse>(WORDPRESS_MEDIA_API_URL, file, {
      headers: {
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Type': file.type || 'application/octet-stream'
      }
    });
  }

  saveResult(result: Partial<ResultRecord>): Observable<ResultRecord> { return this.http.post<ResultRecord>(`${this.apiUrl}results`, { result }); }
  deleteResult(id: number): Observable<unknown> { return this.http.delete(`${this.apiUrl}results/${id}`); }
  updateResult(id: number, field: string, value: unknown): Observable<unknown> { return this.http.patch(`${this.apiUrl}results/${id}`, { field, value }); }
  loadResults(file: File, numberOfHeaderRows: number): Observable<string[][]> {
    const form = new FormData();
    form.append('file', file);
    form.append('numberOfHeaderRows', String(numberOfHeaderRows));
    return this.http.post<string[][]>(`${this.apiV3Url}results/load`, form, {
      headers: { 'Process-Data': 'false' }
    });
  }

  getVolunteerRoles(): Observable<VolunteerRoleRecord[]> {
    return this.http.get<VolunteerRoleRecord[]>(`${this.apiUrl}volunteer-roles`);
  }
  getMeetingVolunteers(meetingId: number): Observable<MeetingVolunteerRecord[]> {
    return this.http.get<MeetingVolunteerRecord[]>(`${this.apiUrl}volunteers/${meetingId}`);
  }
  deleteMeetingVolunteer(meetingId: number, runnerId: number): Observable<unknown> {
    return this.http.delete(`${this.apiUrl}volunteers/${meetingId}/${runnerId}`);
  }
  updateVolunteerRole(id: number, field: string, value: unknown): Observable<unknown> {
    return this.http.patch(`${this.apiUrl}volunteer-roles/${id}`, { field, value });
  }
  saveVolunteerRole(role: string): Observable<unknown> {
    return this.http.post(`${this.apiUrl}volunteer-roles`, { volunteerRole: { role } });
  }
  saveVolunteerAssignments(volunteerAssignments: VolunteerAssignment[]): Observable<unknown> {
    return this.http.post(`${this.apiUrl}volunteers/bulk`, { volunteerAssignments });
  }

  saveRunnerWinners(winners: unknown): Observable<unknown> { return this.http.post(`${this.apiUrl}runnerofthemonth`, { winners }); }
  updateRunnerWinner(id: number, value: number): Observable<unknown> {
    return this.http.patch(`${this.apiV3Url}runnerofthemonth/winners/${id}`, { field: 'runnerId', value });
  }
  sendRunnerOfMonthEmail(email: { year: number; month: number; toAddress: string }): Observable<unknown> {
    return this.http.post(`${this.apiV3Url}runnerofthemonth/vote/email`, { email });
  }

  errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as { message?: string; [key: string]: unknown } | null;
      if (body && typeof body.message === 'string') {
        return body.message;
      }
      if (Array.isArray(error.error) && typeof error.error[0]?.message === 'string') {
        return error.error[0].message;
      }
      return error.message || `Request failed with status ${error.status}.`;
    }
    return error instanceof Error ? error.message : 'An unexpected error occurred.';
  }

}

export function formatDate(value: string | Date | undefined): string | undefined {
  if (!value) return undefined;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
