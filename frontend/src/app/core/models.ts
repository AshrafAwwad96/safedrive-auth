/** Shapes of the API responses (backend/SafeDriveAuth.Api/Contracts). */
export interface User {
  id: number;
  fullName: string;
  email: string;
  phoneNumber: string | null;
}

export interface AuthResponse {
  token: string;
  expiresAt: string;
  user: User;
}

export interface MessageResponse {
  message: string;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  phoneNumber: string | null;
  password: string;
  confirmPassword: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
  confirmPassword: string;
}

export interface Trip {
  id: number;
  vehiclePlate: string;
  startedAt: string;
  endedAt: string;
  distanceKm: number;
  score: number;
  eventCount: number;
}

export interface MyTrips {
  items: Trip[];
  totalCount: number;
  totalDistanceKm: number;
  averageScore: number | null;
}
