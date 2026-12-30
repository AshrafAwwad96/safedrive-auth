import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { readApiError } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';
import { MyTrips } from '../../core/models';

/** The protected page: the signed-in driver's own trips, their name and a Logout button. */
@Component({
  selector: 'app-my-trips',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './my-trips.html',
  styleUrl: './my-trips.css',
})
export class MyTripsPage implements OnInit {
  private readonly http = inject(HttpClient);
  protected readonly auth = inject(AuthService);

  protected readonly trips = signal<MyTrips | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly loggingOut = signal(false);

  protected readonly firstName = computed(() => this.auth.user()?.fullName.split(' ')[0] ?? '');
  protected readonly initials = computed(() =>
    (this.auth.user()?.fullName ?? '')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join(''),
  );

  ngOnInit(): void {
    // Confirms the token with the API after a page refresh (a 401 signs the user out via the interceptor).
    this.auth.refreshUser().subscribe({ error: () => undefined });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.http.get<MyTrips>('/api/trips/mine').subscribe({
      next: (trips) => {
        this.trips.set(trips);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.error.set(readApiError(error).message);
        this.loading.set(false);
      },
    });
  }

  logout(): void {
    this.loggingOut.set(true);
    this.auth.logout();
  }

  protected scoreBand(score: number): 'good' | 'fair' | 'poor' {
    return score >= 80 ? 'good' : score >= 60 ? 'fair' : 'poor';
  }

  protected duration(startedAt: string, endedAt: string): string {
    const minutes = Math.max(
      0,
      Math.round((new Date(endedAt).getTime() - new Date(startedAt).getTime()) / 60000),
    );
    return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;
  }
}
