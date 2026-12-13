import { Role } from '../common/enums.js';
import { StoredFile } from '../common/files.js';
export interface User {
  id: string;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: Role;
  isActive: boolean;
  createdAt: Date;
  deletedAt: Date | null;
  tokenVersion: number;
  photo: StoredFile | null;
}
export const toUserView = (u: User) => ({
  id: u.id,
  email: u.email,
  firstName: u.firstName,
  lastName: u.lastName,
  phone: u.phone,
  role: u.role,
  isActive: u.isActive,
  createdAt: u.createdAt,
});

export const toPersonView = (u: User) => ({
  id: u.id,
  firstName: u.firstName,
  lastName: u.lastName,
});
