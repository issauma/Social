export interface User {
  id: number;
  username: string;
  avatar: string;
}

export interface Post {
  id: number;
  userId: number;
  username: string;
  avatar: string;
  content: string;
  timestamp: string;
}

export interface Message {
  id?: number;
  fromId: number;
  toId: number;
  content: string;
  timestamp: string;
}
