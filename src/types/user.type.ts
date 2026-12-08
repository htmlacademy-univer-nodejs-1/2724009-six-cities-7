export const USER_TYPES = ['regular', 'pro'] as const;

export type User = {
  name: string;
  email: string;
  avatarUrl?: string;
  password: string;
  type: typeof USER_TYPES[number];
};
