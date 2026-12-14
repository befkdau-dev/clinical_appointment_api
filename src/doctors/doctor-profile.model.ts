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
  userId: user.id,
  firstName: user.firstName,
  lastName: user.lastName,
  hasPhoto: user.photo !== null,
  specialty: d.specialty,
  biography: d.biography,
  yearsOfExperience: d.yearsOfExperience,
  consultationFee: d.consultationFee,
});
