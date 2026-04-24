import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { RecommendationRequest, RecommendationResponse } from '../models/recommendation.models';

@Injectable({
  providedIn: 'root'
})
export class RecommendationService {
  private readonly apiUrl = `${environment.aiProxyUrl}/api/recommendation`;

  constructor(private http: HttpClient) {}

  getRecommendation(payload: RecommendationRequest): Observable<RecommendationResponse> {
    console.group('GM REC REQUEST');
    console.log('URL:', this.apiUrl);
    console.log('BODY:', payload);
    console.groupEnd();

    return this.http.post<RecommendationResponse>(this.apiUrl, payload).pipe(
      tap({
        next: response => {
          console.group('GM REC RESPONSE');
          console.log('URL:', this.apiUrl);
          console.log('DATA:', response);
          console.groupEnd();
        },
        error: error => {
          console.group('GM REC ERROR');
          console.log('URL:', this.apiUrl);
          console.error('ERROR:', error);
          console.groupEnd();
        }
      })
    );
  }
}
