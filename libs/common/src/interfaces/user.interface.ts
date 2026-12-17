export interface IUser {
  id: string;
  username: string;
  email: string;
  password: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAuthUser extends Pick<IUser, 'id' | 'email'> {
  role: string[];
}

export interface RequestUser {
  userId: string;
  email: string;
  role: string;
}
