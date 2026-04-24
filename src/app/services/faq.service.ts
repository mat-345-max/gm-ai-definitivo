import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { FaqRequest, FaqResponse } from '../models/faq.models';

@Injectable({
  providedIn: 'root'
})
export class FaqService {
  private readonly apiUrl = `${environment.aiProxyUrl}/api/faq`;

  constructor(private http: HttpClient) {}

  askFaq(payload: FaqRequest): Observable<FaqResponse> {
    console.group('GM FAQ REQUEST');
    console.log('URL:', this.apiUrl);
    console.log('BODY:', payload);
    console.groupEnd();

    return this.http.post<FaqResponse>(this.apiUrl, payload).pipe(
      tap({
        next: response => {
          console.group('GM FAQ RESPONSE');
          console.log('URL:', this.apiUrl);
          console.log('DATA:', response);
          console.groupEnd();
        },
        error: error => {
          console.group('GM FAQ ERROR');
          console.log('URL:', this.apiUrl);
          console.error('ERROR:', error);
          console.groupEnd();
        }
      })
    );
  }
}
