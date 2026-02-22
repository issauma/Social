/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { User, Post, Message } from './types';
import { 
  MessageSquare, 
  Users, 
  Home, 
  Send, 
  Plus, 
  Search,
  LogOut,
  UserPlus,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<'feed' | 'messenger' | 'friends'>('feed');
  const [usernameInput, setUsernameInput] = useState('');
  const [posts, setPosts] = useState<Post[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [friends, setFriends] = useState<User[]>([]);
  const [activeChat, setActiveChat] = useState<User | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [ws, setWs] = useState<WebSocket | null>(null);

  // Initialize WebSocket
  useEffect(() => {
    if (user) {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${protocol}//${window.location.host}`);
      
      socket.onopen = () => {
        socket.send(JSON.stringify({ type: 'identify', userId: user.id }));
      };

      socket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'chat') {
          setMessages(prev => [...prev, data]);
        }
      };

      setWs(socket);
      return () => socket.close();
    }
  }, [user]);

  // Fetch initial data
  useEffect(() => {
    if (user) {
      fetchPosts();
      fetchUsers();
      fetchFriends();
    }
  }, [user]);

  const fetchPosts = async () => {
    const res = await fetch('/api/posts');
    const data = await res.json();
    setPosts(data);
  };

  const fetchUsers = async () => {
    const res = await fetch('/api/users');
    const data = await res.json();
    setUsers(data.filter((u: User) => u.id !== user?.id));
  };

  const fetchFriends = async () => {
    if (!user) return;
    const res = await fetch(`/api/friends/${user.id}`);
    const data = await res.json();
    setFriends(data);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usernameInput.trim()) return;
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: usernameInput }),
    });
    const data = await res.json();
    setUser(data);
  };

  const createPost = async (content: string) => {
    if (!user) return;
    await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id, content }),
    });
    fetchPosts();
  };

  const addFriend = async (friendId: number) => {
    if (!user) return;
    await fetch('/api/friends', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id, friendId }),
    });
    fetchFriends();
  };

  const sendMessage = (toId: number, content: string) => {
    if (!user || !ws) return;
    const msg = { type: 'chat', fromId: user.id, toId, content };
    ws.send(JSON.stringify(msg));
    setMessages(prev => [...prev, { ...msg, timestamp: new Date().toISOString() }]);
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-8 rounded-3xl shadow-sm border border-zinc-200 w-full max-w-md"
        >
          <div className="flex justify-center mb-6">
            <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center text-white">
              <Users size={32} />
            </div>
          </div>
          <h1 className="text-2xl font-bold text-center text-zinc-900 mb-2">Welcome to MiniSocial</h1>
          <p className="text-zinc-500 text-center mb-8">Enter your name to get started</p>
          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="text"
              placeholder="Username"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
            />
            <button
              type="submit"
              className="w-full bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 transition-colors shadow-sm"
            >
              Join Platform
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 flex">
      {/* Sidebar */}
      <nav className="w-20 md:w-64 bg-white border-r border-zinc-200 flex flex-col fixed h-full">
        <div className="p-6 flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shrink-0">
            <Users size={20} />
          </div>
          <span className="font-bold text-xl hidden md:block">MiniSocial</span>
        </div>

        <div className="flex-1 px-3 space-y-1">
          <NavItem 
            icon={<Home size={20} />} 
            label="Feed" 
            active={view === 'feed'} 
            onClick={() => setView('feed')} 
          />
          <NavItem 
            icon={<MessageSquare size={20} />} 
            label="Messages" 
            active={view === 'messenger'} 
            onClick={() => setView('messenger')} 
          />
          <NavItem 
            icon={<Users size={20} />} 
            label="Friends" 
            active={view === 'friends'} 
            onClick={() => setView('friends')} 
          />
        </div>

        <div className="p-4 border-t border-zinc-100">
          <div className="flex items-center gap-3 p-2 rounded-xl hover:bg-zinc-50 transition-colors cursor-pointer group">
            <img src={user.avatar} alt={user.username} className="w-10 h-10 rounded-full border border-zinc-200" />
            <div className="hidden md:block overflow-hidden">
              <p className="font-medium text-sm truncate">{user.username}</p>
              <button 
                onClick={() => setUser(null)}
                className="text-xs text-zinc-500 flex items-center gap-1 hover:text-red-500 transition-colors"
              >
                <LogOut size={12} /> Sign out
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 ml-20 md:ml-64 p-4 md:p-8">
        <div className="max-w-3xl mx-auto">
          <AnimatePresence mode="wait">
            {view === 'feed' && (
              <Feed key="feed" user={user} posts={posts} onCreatePost={createPost} />
            )}
            {view === 'messenger' && (
              <Messenger 
                key="messenger" 
                user={user} 
                friends={friends} 
                messages={messages} 
                onSendMessage={sendMessage}
                activeChat={activeChat}
                setActiveChat={setActiveChat}
                setMessages={setMessages}
              />
            )}
            {view === 'friends' && (
              <Friends 
                key="friends" 
                users={users} 
                friends={friends} 
                onAddFriend={addFriend} 
              />
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

function NavItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${
        active 
          ? 'bg-indigo-50 text-indigo-600 font-semibold' 
          : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900'
      }`}
    >
      {icon}
      <span className="hidden md:block">{label}</span>
    </button>
  );
}

interface FeedProps {
  key?: string;
  user: User;
  posts: Post[];
  onCreatePost: (content: string) => void;
}

function Feed({ user, posts, onCreatePost }: FeedProps) {
  const [content, setContent] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    onCreatePost(content);
    setContent('');
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div className="bg-white p-6 rounded-3xl border border-zinc-200 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex gap-4">
            <img src={user.avatar} className="w-12 h-12 rounded-full" alt="" />
            <textarea
              placeholder="What's on your mind?"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="flex-1 bg-zinc-50 rounded-2xl p-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none min-h-[100px]"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="bg-indigo-600 text-white px-6 py-2 rounded-xl font-semibold hover:bg-indigo-700 transition-colors flex items-center gap-2"
            >
              <Plus size={18} /> Post
            </button>
          </div>
        </form>
      </div>

      <div className="space-y-4">
        {posts.map((post) => (
          <div key={post.id} className="bg-white p-6 rounded-3xl border border-zinc-200 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <img src={post.avatar} className="w-10 h-10 rounded-full" alt="" />
              <div>
                <p className="font-semibold text-zinc-900">{post.username}</p>
                <p className="text-xs text-zinc-500">{new Date(post.timestamp).toLocaleString()}</p>
              </div>
            </div>
            <p className="text-zinc-700 leading-relaxed">{post.content}</p>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

function Messenger({ user, friends, messages, onSendMessage, activeChat, setActiveChat, setMessages }: any) {
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeChat) {
      fetch(`/api/messages/${user.id}/${activeChat.id}`)
        .then(res => res.json())
        .then(data => setMessages(data));
    }
  }, [activeChat]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !activeChat) return;
    onSendMessage(activeChat.id, input);
    setInput('');
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="bg-white rounded-3xl border border-zinc-200 shadow-sm overflow-hidden flex h-[calc(100vh-8rem)]"
    >
      <div className="w-1/3 border-r border-zinc-100 flex flex-col">
        <div className="p-4 border-bottom border-zinc-100">
          <h2 className="font-bold text-lg">Chats</h2>
        </div>
        <div className="flex-1 overflow-y-auto">
          {friends.map((friend: User) => (
            <button
              key={friend.id}
              onClick={() => setActiveChat(friend)}
              className={`w-full flex items-center gap-3 p-4 hover:bg-zinc-50 transition-colors ${activeChat?.id === friend.id ? 'bg-indigo-50' : ''}`}
            >
              <img src={friend.avatar} className="w-12 h-12 rounded-full" alt="" />
              <div className="text-left">
                <p className="font-semibold text-sm">{friend.username}</p>
                <p className="text-xs text-zinc-500">Click to chat</p>
              </div>
            </button>
          ))}
          {friends.length === 0 && (
            <div className="p-8 text-center text-zinc-400">
              <Users size={32} className="mx-auto mb-2 opacity-20" />
              <p className="text-sm">No friends yet to chat with</p>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col bg-zinc-50/30">
        {activeChat ? (
          <>
            <div className="p-4 bg-white border-b border-zinc-100 flex items-center gap-3">
              <img src={activeChat.avatar} className="w-10 h-10 rounded-full" alt="" />
              <p className="font-semibold">{activeChat.username}</p>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.filter((m: any) => (m.fromId === user.id && m.toId === activeChat.id) || (m.fromId === activeChat.id && m.toId === user.id)).map((msg: any, i: number) => (
                <div key={i} className={`flex ${msg.fromId === user.id ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[70%] p-3 rounded-2xl text-sm ${
                    msg.fromId === user.id 
                      ? 'bg-indigo-600 text-white rounded-tr-none' 
                      : 'bg-white border border-zinc-200 text-zinc-800 rounded-tl-none'
                  }`}>
                    {msg.content}
                  </div>
                </div>
              ))}
              <div ref={scrollRef} />
            </div>
            <form onSubmit={handleSend} className="p-4 bg-white border-t border-zinc-100 flex gap-2">
              <input
                type="text"
                placeholder="Type a message..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="flex-1 bg-zinc-50 px-4 py-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button type="submit" className="bg-indigo-600 text-white p-2 rounded-xl hover:bg-indigo-700 transition-colors">
                <Send size={20} />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-zinc-400">
            <div className="text-center">
              <MessageSquare size={48} className="mx-auto mb-4 opacity-10" />
              <p>Select a friend to start chatting</p>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

interface FriendsProps {
  key?: string;
  users: User[];
  friends: User[];
  onAddFriend: (id: number) => void;
}

function Friends({ users, friends, onAddFriend }: FriendsProps) {
  const [search, setSearch] = useState('');
  const filteredUsers = users.filter(u => u.username.toLowerCase().includes(search.toLowerCase()));

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div className="bg-white p-6 rounded-3xl border border-zinc-200 shadow-sm">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={20} />
          <input
            type="text"
            placeholder="Search people to add..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-zinc-50 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredUsers.map((u) => {
          const isFriend = friends.some(f => f.id === u.id);
          return (
            <div key={u.id} className="bg-white p-4 rounded-3xl border border-zinc-200 shadow-sm flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img src={u.avatar} className="w-12 h-12 rounded-full" alt="" />
                <p className="font-semibold text-zinc-900">{u.username}</p>
              </div>
              {isFriend ? (
                <div className="flex items-center gap-1 text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full text-sm font-medium">
                  <Check size={14} /> Friend
                </div>
              ) : (
                <button
                  onClick={() => onAddFriend(u.id)}
                  className="flex items-center gap-1 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-4 py-2 rounded-xl text-sm font-semibold transition-colors"
                >
                  <UserPlus size={16} /> Add
                </button>
              )}
            </div>
          );
        })}
        {filteredUsers.length === 0 && (
          <div className="col-span-full py-12 text-center text-zinc-400">
            <Search size={48} className="mx-auto mb-4 opacity-10" />
            <p>No users found matching your search</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}
