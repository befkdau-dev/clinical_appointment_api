import { User } from '../users/user.model.js';

export interface DoctorProfile {
  id: string;
  userId: string;
  specialty: string;
  biography: string;
  yearsOfExperience: number;
  consultationFee: number;
}

export const toDoctorView = (d: DoctorProfile, user: User) => ({
  id: d.id,
  firstName: user.firstName,
  lastName: user.lastName,
  specialty: d.specialty,
  biography: d.biography,
  yearsOfExperience: d.yearsOfExperience,
  consultationFee: d.consultationFee,
});
