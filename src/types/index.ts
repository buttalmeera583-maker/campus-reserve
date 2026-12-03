export type UserRole = 'student' | 'staff' | 'admin';

export type BookingStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export type ResourceType =
  | 'classroom'
  | 'computer_lab'
  | 'seminar_hall'
  | 'meeting_room'
  | 'auditorium'
  | 'sports_room'
  | 'other';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  university_id: string;
  role: UserRole;
  created_at: string;
}

export interface Resource {
  id: string;
  name: string;
  type: ResourceType;
  capacity: number;
  location: string;
  description: string;
  is_active: boolean;
  created_at: string;
}

export interface Booking {
  id: string;
  user_id: string;
  resource_id: string;
  start_time: string;
  end_time: string;
  reason: string;
  status: BookingStatus;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  resources?: Pick<Resource, 'id' | 'name' | 'type' | 'location' | 'capacity' | 'is_active'> | null;
  profiles?: Pick<Profile, 'id' | 'full_name' | 'email' | 'university_id' | 'role'> | null;
}

export interface AvailabilitySlot {
  id: string;
  resource_id: string;
  start_time: string;
  end_time: string;
  status: Extract<BookingStatus, 'pending' | 'approved'>;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface BookingReportData {
  start_date: string;
  end_date: string;
  total_bookings: number;
  by_status: { status: BookingStatus; count: number }[];
  by_resource: {
    resource_id: string;
    resource_name: string;
    resource_type: ResourceType;
    count: number;
    approved_count: number;
    approved_hours: number;
  }[];
  top_rooms: {
    resource_id: string;
    resource_name: string;
    resource_type: ResourceType;
    count: number;
    approved_count: number;
    approved_hours: number;
  }[];
  by_day: { day: string; count: number; approved_count: number }[];
  by_role: { role: UserRole; count: number }[];
}
