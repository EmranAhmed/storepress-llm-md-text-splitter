---
title: React Hooks Complete Guide
author: React Documentation Team
version: 4.0
last_updated: 2025-02-14
description: A comprehensive guide to all React hooks with practical examples, advanced patterns, and video tutorials
---

# React Hooks Complete Guide

This comprehensive guide covers all React hooks from basic to advanced, with practical examples, best practices, performance optimization techniques, and curated video tutorials.

## Table of Contents

1. Introduction to Hooks
2. useState Hook
3. useEffect Hook
4. useContext Hook
5. useReducer Hook
6. useCallback Hook
7. useMemo Hook
8. useRef Hook
9. useImperativeHandle Hook
10. useLayoutEffect Hook
11. useDebugValue Hook
12. useId Hook
13. useTransition Hook
14. useDeferredValue Hook
15. useSyncExternalStore Hook
16. useInsertionEffect Hook
17. Custom Hooks Patterns
18. Advanced Hook Patterns
19. Performance Optimization
20. Testing Hooks
21. Common Pitfalls and Solutions

---

## Introduction to Hooks

React Hooks were introduced in React 16.8 to allow you to use state and other React features without writing a class. Hooks are functions that let you "hook into" React state and lifecycle features from function components.

### Why Hooks?

Before hooks, React developers faced several challenges:

1. **Complex components** became hard to understand with lifecycle methods
2. **Reusing stateful logic** between components was difficult
3. **Classes confused** both people and machines
4. **Wrapper hell** with render props and higher-order components

### Rules of Hooks

React hooks must follow two critical rules:

```jsx
// ✅ CORRECT: Call hooks at the top level
function MyComponent() {
  const [state, setState] = useState(0);
  useEffect(() => {
    // side effect
  }, []);
  
  return <div>{state}</div>;
}

// ❌ WRONG: Don't call hooks inside conditions
function BadComponent() {
  if (someCondition) {
    const [state, setState] = useState(0); // WRONG!
  }
  return null;
}

// ❌ WRONG: Don't call hooks inside loops
function AnotherBadComponent() {
  for (let i = 0; i < 10; i++) {
    useEffect(() => {}); // WRONG!
  }
  return null;
}

// ❌ WRONG: Don't call hooks in regular functions
function regularFunction() {
  const [state, setState] = useState(0); // WRONG!
}
```

**Rule 1: Only Call Hooks at the Top Level**
Don't call hooks inside loops, conditions, or nested functions. This ensures hooks are called in the same order each time a component renders.

**Rule 2: Only Call Hooks from React Functions**
Call hooks from React function components or custom hooks, not from regular JavaScript functions.

### ESLint Plugin

Install the ESLint plugin to enforce hooks rules:

```bash
npm install eslint-plugin-react-hooks --save-dev
```

Configure in `.eslintrc`:

```json
{
  "plugins": ["react-hooks"],
  "rules": {
    "react-hooks/rules-of-hooks": "error",
    "react-hooks/exhaustive-deps": "warn"
  }
}
```

### Video Resources

- [Introduction to React Hooks](https://www.youtube.com/watch?v=dpw9EHDh2bM) - Official React Conf Talk
- [Why React Hooks?](https://www.youtube.com/watch?v=eX_L39UvZes) - Dan Abramov
- [Hooks at a Glance](https://www.youtube.com/watch?v=mxK8b99iJTg) - Traversy Media

### Further Reading

- [Official React Hooks Documentation](https://react.dev/reference/react)
- [Hooks FAQ](https://react.dev/learn/reusing-logic-with-custom-hooks)
- [Introducing Hooks (Blog Post)](https://legacy.reactjs.org/docs/hooks-intro.html)

---

## useState Hook

The `useState` hook is the most fundamental hook that adds state management to functional components. It returns a stateful value and a function to update it.

### Basic Usage

```jsx
import { useState } from 'react';

function Counter() {
  const [count, setCount] = useState(0);
  
  return (
    <div>
      <p>You clicked {count} times</p>
      <button onClick={() => setCount(count + 1)}>
        Click me
      </button>
    </div>
  );
}

export default Counter;
```

### Functional Updates

When the new state depends on the previous state, use the functional form:

```jsx
function Counter() {
  const [count, setCount] = useState(0);
  
  function increment() {
    // ✅ CORRECT: Functional update
    setCount(prevCount => prevCount + 1);
  }
  
  function incrementWrong() {
    // ❌ WRONG: May produce stale values in event handlers
    setCount(count + 1);
  }
  
  function incrementThreeTimes() {
    // This will correctly increment by 3
    setCount(c => c + 1);
    setCount(c => c + 1);
    setCount(c => c + 1);
  }
  
  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={increment}>Increment</button>
      <button onClick={incrementThreeTimes}>+3</button>
    </div>
  );
}
```

### Lazy Initialization

For expensive initial state calculations, pass a function:

```jsx
function ExpensiveComponent() {
  // ❌ WRONG: Runs on every render
  const [state, setState] = useState(expensiveComputation());
  
  // ✅ CORRECT: Only runs once
  const [state, setState] = useState(() => expensiveComputation());
  
  return <div>{state}</div>;
}

function expensiveComputation() {
  console.log('Computing...');
  let result = 0;
  for (let i = 0; i < 1000000; i++) {
    result += i;
  }
  return result;
}
```

### Multiple State Variables

```jsx
function UserForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [age, setAge] = useState(0);
  const [isSubscribed, setIsSubscribed] = useState(false);
  
  function handleSubmit(e) {
    e.preventDefault();
    console.log({ name, email, age, isSubscribed });
  }
  
  return (
    <form onSubmit={handleSubmit}>
      <input
        type="text"
        value={name}
        onChange={e => setName(e.target.value)}
        placeholder="Name"
      />
      <input
        type="email"
        value={email}
        onChange={e => setEmail(e.target.value)}
        placeholder="Email"
      />
      <input
        type="number"
        value={age}
        onChange={e => setAge(Number(e.target.value))}
        placeholder="Age"
      />
      <label>
        <input
          type="checkbox"
          checked={isSubscribed}
          onChange={e => setIsSubscribed(e.target.checked)}
        />
        Subscribe to newsletter
      </label>
      <button type="submit">Submit</button>
    </form>
  );
}
```

### Object State

```jsx
function UserProfile() {
  const [user, setUser] = useState({
    name: '',
    email: '',
    preferences: {
      theme: 'light',
      notifications: true
    }
  });
  
  function updateName(name) {
    // ✅ CORRECT: Spread previous state
    setUser(prevUser => ({
      ...prevUser,
      name
    }));
  }
  
  function updateTheme(theme) {
    // ✅ CORRECT: Nested object update
    setUser(prevUser => ({
      ...prevUser,
      preferences: {
        ...prevUser.preferences,
        theme
      }
    }));
  }
  
  function updateNameWrong(name) {
    // ❌ WRONG: Loses other properties
    setUser({ name });
  }
  
  return (
    <div>
      <input
        value={user.name}
        onChange={e => updateName(e.target.value)}
      />
      <select
        value={user.preferences.theme}
        onChange={e => updateTheme(e.target.value)}
      >
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </div>
  );
}
```

### Array State

```jsx
function TodoList() {
  const [todos, setTodos] = useState([]);
  const [input, setInput] = useState('');
  
  function addTodo() {
    if (!input.trim()) return;
    
    setTodos(prevTodos => [
      ...prevTodos,
      {
        id: Date.now(),
        text: input,
        completed: false
      }
    ]);
    setInput('');
  }
  
  function removeTodo(id) {
    setTodos(prevTodos => prevTodos.filter(todo => todo.id !== id));
  }
  
  function toggleTodo(id) {
    setTodos(prevTodos =>
      prevTodos.map(todo =>
        todo.id === id
          ? { ...todo, completed: !todo.completed }
          : todo
      )
    );
  }
  
  function clearCompleted() {
    setTodos(prevTodos => prevTodos.filter(todo => !todo.completed));
  }
  
  return (
    <div>
      <input
        value={input}
        onChange={e => setInput(e.target.value)}
        onKeyPress={e => e.key === 'Enter' && addTodo()}
      />
      <button onClick={addTodo}>Add Todo</button>
      <button onClick={clearCompleted}>Clear Completed</button>
      
      <ul>
        {todos.map(todo => (
          <li key={todo.id}>
            <input
              type="checkbox"
              checked={todo.completed}
              onChange={() => toggleTodo(todo.id)}
            />
            <span style={{
              textDecoration: todo.completed ? 'line-through' : 'none'
            }}>
              {todo.text}
            </span>
            <button onClick={() => removeTodo(todo.id)}>Delete</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

### State Batching

React batches state updates for performance:

```jsx
function BatchingExample() {
  const [count, setCount] = useState(0);
  const [flag, setFlag] = useState(false);
  
  function handleClick() {
    // React 18+: These are batched even in async
    setTimeout(() => {
      setCount(c => c + 1);
      setFlag(f => !f);
      // Only one re-render happens
    }, 1000);
  }
  
  console.log('Rendered'); // Logs once per update
  
  return (
    <div>
      <p>Count: {count}</p>
      <p>Flag: {flag.toString()}</p>
      <button onClick={handleClick}>Update</button>
    </div>
  );
}
```

### Resetting State with Key

```jsx
function Form({ userId }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  
  // Reset form when userId changes
  return (
    <form key={userId}>
      <input
        value={name}
        onChange={e => setName(e.target.value)}
      />
      <input
        value={email}
        onChange={e => setEmail(e.target.value)}
      />
    </form>
  );
}
```

### useState with TypeScript

```tsx
import { useState } from 'react';

interface User {
  id: number;
  name: string;
  email: string;
}

function UserComponent() {
  // Type inference
  const [count, setCount] = useState(0); // number
  
  // Explicit typing
  const [user, setUser] = useState<User | null>(null);
  
  // Union types
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  
  // Array with type
  const [users, setUsers] = useState<User[]>([]);
  
  return (
    <div>
      <p>Count: {count}</p>
      {user && <p>User: {user.name}</p>}
      <p>Status: {status}</p>
    </div>
  );
}
```

### Video Resources

- [useState Deep Dive](https://www.youtube.com/watch?v=O6P86uwfdR0) - Web Dev Simplified
- [React useState Hook by Example](https://www.youtube.com/watch?v=-3lL8oyev9w) - Codevolution
- [Advanced useState Patterns](https://www.youtube.com/watch?v=9KVcJMJVkfc) - Jack Herrington

### Further Reading

- [useState API Reference](https://react.dev/reference/react/useState)
- [State: A Component's Memory](https://react.dev/learn/state-a-components-memory)
- [Choosing the State Structure](https://react.dev/learn/choosing-the-state-structure)

---

## useEffect Hook

The `useEffect` hook lets you perform side effects in function components. It serves the same purpose as `componentDidMount`, `componentDidUpdate`, and `componentWillUnmount` combined.

### Basic Usage

```jsx
import { useState, useEffect } from 'react';

function DocumentTitle() {
  const [count, setCount] = useState(0);
  
  useEffect(() => {
    document.title = `You clicked ${count} times`;
  });
  
  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => setCount(count + 1)}>
        Click me
      </button>
    </div>
  );
}
```

### Effect with Cleanup

```jsx
function Timer() {
  const [seconds, setSeconds] = useState(0);
  
  useEffect(() => {
    const interval = setInterval(() => {
      setSeconds(s => s + 1);
    }, 1000);
    
    // Cleanup function
    return () => {
      clearInterval(interval);
      console.log('Timer cleaned up');
    };
  }, []); // Empty deps = run once on mount
  
  return <div>Seconds: {seconds}</div>;
}
```

### Dependency Array

```jsx
function UserProfile({ userId }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    let cancelled = false;
    
    async function fetchUser() {
      setLoading(true);
      try {
        const response = await fetch(`/api/users/${userId}`);
        const data = await response.json();
        
        if (!cancelled) {
          setUser(data);
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Failed to fetch user:', error);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    
    fetchUser();
    
    return () => {
      cancelled = true;
    };
  }, [userId]); // Re-run when userId changes
  
  if (loading) return <p>Loading...</p>;
  if (!user) return <p>User not found</p>;
  
  return (
    <div>
      <h1>{user.name}</h1>
      <p>{user.email}</p>
    </div>
  );
}
```

### Effect Dependency Patterns

```jsx
function DependencyPatterns() {
  const [count, setCount] = useState(0);
  const [name, setName] = useState('');
  
  // ❌ WRONG: Missing dependencies
  useEffect(() => {
    console.log(count); // Uses count but not in deps
  }, []);
  
  // ✅ CORRECT: All dependencies included
  useEffect(() => {
    console.log(count);
  }, [count]);
  
  // ✅ CORRECT: No dependencies needed
  useEffect(() => {
    const id = setInterval(() => {
      setCount(c => c + 1); // Doesn't reference count directly
    }, 1000);
    return () => clearInterval(id);
  }, []);
  
  // Effect with multiple dependencies
  useEffect(() => {
    console.log(`Count: ${count}, Name: ${name}`);
  }, [count, name]);
  
  return (
    <div>
      <p>Count: {count}</p>
      <input value={name} onChange={e => setName(e.target.value)} />
    </div>
  );
}
```

### Data Fetching Patterns

```jsx
function DataFetching({ endpoint }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  useEffect(() => {
    const controller = new AbortController();
    
    async function fetchData() {
      setLoading(true);
      setError(null);
      
      try {
        const response = await fetch(endpoint, {
          signal: controller.signal
        });
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        setData(result);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message);
        }
      } finally {
        setLoading(false);
      }
    }
    
    fetchData();
    
    return () => {
      controller.abort();
    };
  }, [endpoint]);
  
  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;
  
  return (
    <div>
      <pre>{JSON.stringify(data, null, 2)}</pre>
    </div>
  );
}
```

### Event Listeners

```jsx
function MouseTracker() {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  
  useEffect(() => {
    function handleMouseMove(event) {
      setPosition({
        x: event.clientX,
        y: event.clientY
      });
    }
    
    window.addEventListener('mousemove', handleMouseMove);
    
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []); // Empty array = only set up once
  
  return (
    <div>
      Mouse position: ({position.x}, {position.y})
    </div>
  );
}
```

### Subscriptions

```jsx
function ChatRoom({ roomId }) {
  const [messages, setMessages] = useState([]);
  
  useEffect(() => {
    const socket = new WebSocket(`ws://localhost:8080/chat/${roomId}`);
    
    socket.addEventListener('open', () => {
      console.log('Connected to chat room');
    });
    
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      setMessages(prev => [...prev, message]);
    });
    
    socket.addEventListener('error', (error) => {
      console.error('WebSocket error:', error);
    });
    
    return () => {
      socket.close();
      console.log('Disconnected from chat room');
    };
  }, [roomId]);
  
  return (
    <div>
      <h2>Room: {roomId}</h2>
      <ul>
        {messages.map((msg, i) => (
          <li key={i}>{msg.text}</li>
        ))}
      </ul>
    </div>
  );
}
```

### Local Storage Sync

```jsx
function PersistentCounter() {
  const [count, setCount] = useState(() => {
    const saved = localStorage.getItem('count');
    return saved ? parseInt(saved, 10) : 0;
  });
  
  useEffect(() => {
    localStorage.setItem('count', count.toString());
  }, [count]);
  
  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => setCount(c => c + 1)}>Increment</button>
      <button onClick={() => setCount(0)}>Reset</button>
    </div>
  );
}
```

### Conditional Effects

```jsx
function ConditionalEffect({ shouldLog, message }) {
  useEffect(() => {
    if (shouldLog) {
      console.log(message);
    }
  }, [shouldLog, message]);
  
  return <div>{message}</div>;
}

// Alternative: Multiple effects
function MultipleEffects({ isAuthenticated, userId }) {
  // Effect only for authenticated users
  useEffect(() => {
    if (!isAuthenticated) return;
    
    console.log('User logged in:', userId);
    
    // Analytics tracking
    trackUserLogin(userId);
  }, [isAuthenticated, userId]);
  
  // Effect only for guests
  useEffect(() => {
    if (isAuthenticated) return;
    
    console.log('Guest browsing');
  }, [isAuthenticated]);
  
  return <div>Content</div>;
}
```

### Async Effects Pattern

```jsx
function AsyncEffect({ id }) {
  const [data, setData] = useState(null);
  
  useEffect(() => {
    // ❌ WRONG: Cannot make effect callback async
    // useEffect(async () => { ... }, []);
    
    // ✅ CORRECT: Define async function inside
    async function loadData() {
      const result = await fetchData(id);
      setData(result);
    }
    
    loadData();
  }, [id]);
  
  // ✅ CORRECT: Using IIFE
  useEffect(() => {
    (async () => {
      const result = await fetchData(id);
      setData(result);
    })();
  }, [id]);
  
  // ✅ CORRECT: With cleanup
  useEffect(() => {
    let active = true;
    
    (async () => {
      const result = await fetchData(id);
      if (active) {
        setData(result);
      }
    })();
    
    return () => {
      active = false;
    };
  }, [id]);
  
  return <div>{data}</div>;
}
```

### Debugging Effects

```jsx
function DebugEffect({ prop1, prop2 }) {
  // Log when component renders
  console.log('Component rendered', { prop1, prop2 });
  
  // Log when effect runs
  useEffect(() => {
    console.log('Effect executed', { prop1, prop2 });
    
    return () => {
      console.log('Effect cleanup', { prop1, prop2 });
    };
  }, [prop1, prop2]);
  
  return <div>Check console</div>;
}

// Use custom hook for dependency tracking
function useWhyDidYouUpdate(name, props) {
  const previousProps = useRef();
  
  useEffect(() => {
    if (previousProps.current) {
      const allKeys = Object.keys({ ...previousProps.current, ...props });
      const changedProps = {};
      
      allKeys.forEach(key => {
        if (previousProps.current[key] !== props[key]) {
          changedProps[key] = {
            from: previousProps.current[key],
            to: props[key]
          };
        }
      });
      
      if (Object.keys(changedProps).length > 0) {
        console.log('[why-did-you-update]', name, changedProps);
      }
    }
    
    previousProps.current = props;
  });
}
```

### Effect Execution Order

```jsx
function EffectOrder() {
  const [count, setCount] = useState(0);
  
  console.log('1. Render');
  
  useEffect(() => {
    console.log('3. Effect without deps (every render)');
  });
  
  useEffect(() => {
    console.log('4. Effect with empty deps (mount only)');
    return () => {
      console.log('Cleanup: mount-only effect');
    };
  }, []);
  
  useEffect(() => {
    console.log('5. Effect with deps (when count changes)');
    return () => {
      console.log('Cleanup: count effect');
    };
  }, [count]);
  
  return (
    <button onClick={() => {
      console.log('2. Button clicked');
      setCount(c => c + 1);
    }}>
      Count: {count}
    </button>
  );
}

// Execution order on mount:
// 1. Render
// 3. Effect without deps
// 4. Effect with empty deps
// 5. Effect with deps

// Execution order on update:
// 1. Render
// Cleanup: count effect
// 3. Effect without deps
// 5. Effect with deps
```

### useEffect vs useLayoutEffect

```jsx
import { useEffect, useLayoutEffect } from 'react';

function EffectComparison() {
  // Runs AFTER browser paint (asynchronous)
  useEffect(() => {
    console.log('useEffect: After paint');
  });
  
  // Runs BEFORE browser paint (synchronous)
  useLayoutEffect(() => {
    console.log('useLayoutEffect: Before paint');
  });
  
  return <div>Check console for timing</div>;
}

// Use useLayoutEffect for:
// - Measuring DOM elements
// - Making DOM mutations that need to be visible immediately
// - Preventing visual flickering

function MeasureElement() {
  const [height, setHeight] = useState(0);
  const ref = useRef(null);
  
  useLayoutEffect(() => {
    if (ref.current) {
      setHeight(ref.current.getBoundingClientRect().height);
    }
  }, []);
  
  return (
    <div>
      <div ref={ref}>Content to measure</div>
      <p>Height: {height}px</p>
    </div>
  );
}
```

### Video Resources

- [useEffect Complete Guide](https://www.youtube.com/watch?v=0ZJgIjIuY7U) - Web Dev Simplified
- [A Complete Guide to useEffect](https://www.youtube.com/watch?v=gv9ugDJ1ynU) - Dan Abramov
- [useEffect Cleanup Function](https://www.youtube.com/watch?v=QQYeipc_cik) - Codevolution
- [Async useEffect](https://www.youtube.com/watch?v=8D2aaRN8p1s) - Jack Herrington

### Further Reading

- [useEffect API Reference](https://react.dev/reference/react/useEffect)
- [A Complete Guide to useEffect](https://overreacted.io/a-complete-guide-to-useeffect/) - Dan Abramov
- [Synchronizing with Effects](https://react.dev/learn/synchronizing-with-effects)
- [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect)

---

## useContext Hook

The `useContext` hook allows you to consume context values without wrapping components in a Consumer. It makes sharing state across the component tree much simpler.

### Basic Usage

```jsx
import { createContext, useContext, useState } from 'react';

// Create context
const ThemeContext = createContext();

function App() {
  const [theme, setTheme] = useState('light');
  
  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      <Toolbar />
    </ThemeContext.Provider>
  );
}

function Toolbar() {
  return (
    <div>
      <ThemedButton />
    </div>
  );
}

function ThemedButton() {
  // Consume context
  const { theme, setTheme } = useContext(ThemeContext);
  
  return (
    <button
      style={{
        background: theme === 'dark' ? '#333' : '#fff',
        color: theme === 'dark' ? '#fff' : '#333'
      }}
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
    >
      Toggle Theme (Current: {theme})
    </button>
  );
}

export default App;
```

### Creating Custom Context Hook

```jsx
import { createContext, useContext, useState } from 'react';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  
  async function login(credentials) {
    setLoading(true);
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials)
      });
      const userData = await response.json();
      setUser(userData);
    } catch (error) {
      console.error('Login failed:', error);
    } finally {
      setLoading(false);
    }
  }
  
  function logout() {
    setUser(null);
  }
  
  const value = {
    user,
    loading,
    login,
    logout,
    isAuthenticated: !!user
  };
  
  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// Custom hook for consuming auth context
export function useAuth() {
  const context = useContext(AuthContext);
  
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  
  return context;
}

// Usage
function UserProfile() {
  const { user, logout } = useAuth();
  
  return (
    <div>
      <h1>Welcome, {user.name}</h1>
      <button onClick={logout}>Logout</button>
    </div>
  );
}

function LoginButton() {
  const { login, loading } = useAuth();
  
  function handleLogin() {
    login({ username: 'user', password: 'pass' });
  }
  
  return (
    <button onClick={handleLogin} disabled={loading}>
      {loading ? 'Logging in...' : 'Login'}
    </button>
  );
}
```

### Multiple Contexts

```jsx
const ThemeContext = createContext();
const UserContext = createContext();
const LanguageContext = createContext();

function App() {
  return (
    <ThemeContext.Provider value="dark">
      <UserContext.Provider value={{ name: 'John' }}>
        <LanguageContext.Provider value="en">
          <Dashboard />
        </LanguageContext.Provider>
      </UserContext.Provider>
    </ThemeContext.Provider>
  );
}

function Dashboard() {
  const theme = useContext(ThemeContext);
  const user = useContext(UserContext);
  const language = useContext(LanguageContext);
  
  return (
    <div>
      <p>Theme: {theme}</p>
      <p>User: {user.name}</p>
      <p>Language: {language}</p>
    </div>
  );
}
```

### Context with Reducer

```jsx
import { createContext, useContext, useReducer } from 'react';

const CartContext = createContext();

const initialState = {
  items: [],
  total: 0
};

function cartReducer(state, action) {
  switch (action.type) {
    case 'ADD_ITEM':
      const existingIndex = state.items.findIndex(
        item => item.id === action.payload.id
      );
      
      if (existingIndex > -1) {
        const updatedItems = [...state.items];
        updatedItems[existingIndex].quantity += 1;
        return {
          ...state,
          items: updatedItems,
          total: state.total + action.payload.price
        };
      }
      
      return {
        ...state,
        items: [...state.items, { ...action.payload, quantity: 1 }],
        total: state.total + action.payload.price
      };
      
    case 'REMOVE_ITEM':
      const itemToRemove = state.items.find(item => item.id === action.payload);
      return {
        ...state,
        items: state.items.filter(item => item.id !== action.payload),
        total: state.total - (itemToRemove.price * itemToRemove.quantity)
      };
      
    case 'UPDATE_QUANTITY':
      const items = state.items.map(item =>
        item.id === action.payload.id
          ? { ...item, quantity: action.payload.quantity }
          : item
      );
      const total = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
      return { ...state, items, total };
      
    case 'CLEAR_CART':
      return initialState;
      
    default:
      return state;
  }
}

export function CartProvider({ children }) {
  const [state, dispatch] = useReducer(cartReducer, initialState);
  
  return (
    <CartContext.Provider value={{ state, dispatch }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  
  if (!context) {
    throw new Error('useCart must be used within CartProvider');
  }
  
  return context;
}

// Usage
function ProductCard({ product }) {
  const { dispatch } = useCart();
  
  function addToCart() {
    dispatch({ type: 'ADD_ITEM', payload: product });
  }
  
  return (
    <div>
      <h3>{product.name}</h3>
      <p>${product.price}</p>
      <button onClick={addToCart}>Add to Cart</button>
    </div>
  );
}

function CartSummary() {
  const { state, dispatch } = useCart();
  
  return (
    <div>
      <h2>Cart ({state.items.length} items)</h2>
      <p>Total: ${state.total.toFixed(2)}</p>
      <ul>
        {state.items.map(item => (
          <li key={item.id}>
            {item.name} x {item.quantity} = ${(item.price * item.quantity).toFixed(2)}
            <button onClick={() => dispatch({ type: 'REMOVE_ITEM', payload: item.id })}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      <button onClick={() => dispatch({ type: 'CLEAR_CART' })}>
        Clear Cart
      </button>
    </div>
  );
}
```

### Default Context Values

```jsx
const ThemeContext = createContext({
  theme: 'light',
  setTheme: () => {}
});

// Components can use this without a Provider (uses defaults)
function ThemedComponent() {
  const { theme } = useContext(ThemeContext);
  return <div>Theme: {theme}</div>;
}

// Or with a Provider to override defaults
function App() {
  const [theme, setTheme] = useState('dark');
  
  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      <ThemedComponent />
    </ThemeContext.Provider>
  );
}
```

### Context for Dependency Injection

```jsx
import { createContext, useContext } from 'react';

class ApiService {
  async fetchUsers() {
    const response = await fetch('/api/users');
    return response.json();
  }
  
  async fetchPosts() {
    const response = await fetch('/api/posts');
    return response.json();
  }
}

class MockApiService {
  async fetchUsers() {
    return [{ id: 1, name: 'Mock User' }];
  }
  
  async fetchPosts() {
    return [{ id: 1, title: 'Mock Post' }];
  }
}

const ApiContext = createContext();

export function ApiProvider({ children, service = new ApiService() }) {
  return (
    <ApiContext.Provider value={service}>
      {children}
    </ApiContext.Provider>
  );
}

export function useApi() {
  const context = useContext(ApiContext);
  if (!context) {
    throw new Error('useApi must be used within ApiProvider');
  }
  return context;
}

// Usage in production
function App() {
  return (
    <ApiProvider>
      <UserList />
    </ApiProvider>
  );
}

// Usage in tests
function TestApp() {
  return (
    <ApiProvider service={new MockApiService()}>
      <UserList />
    </ApiProvider>
  );
}

function UserList() {
  const api = useApi();
  const [users, setUsers] = useState([]);
  
  useEffect(() => {
    api.fetchUsers().then(setUsers);
  }, [api]);
  
  return (
    <ul>
      {users.map(user => (
        <li key={user.id}>{user.name}</li>
      ))}
    </ul>
  );
}
```

### Performance Optimization

```jsx
import { createContext, useContext, useState, useMemo } from 'react';

const ExpensiveContext = createContext();

export function ExpensiveProvider({ children }) {
  const [count, setCount] = useState(0);
  const [data, setData] = useState({ value: 'initial' });
  
  // ❌ WRONG: Creates new object on every render
  const wrongValue = { count, setCount, data, setData };
  
  // ✅ CORRECT: Memoize the context value
  const value = useMemo(
    () => ({ count, setCount, data, setData }),
    [count, data]
  );
  
  return (
    <ExpensiveContext.Provider value={value}>
      {children}
    </ExpensiveContext.Provider>
  );
}

// Split contexts for better performance
const CountContext = createContext();
const DataContext = createContext();

export function SplitProvider({ children }) {
  const [count, setCount] = useState(0);
  const [data, setData] = useState({ value: 'initial' });
  
  const countValue = useMemo(() => ({ count, setCount }), [count]);
  const dataValue = useMemo(() => ({ data, setData }), [data]);
  
  return (
    <CountContext.Provider value={countValue}>
      <DataContext.Provider value={dataValue}>
        {children}
      </DataContext.Provider>
    </CountContext.Provider>
  );
}

// Components only re-render when their context changes
function CountDisplay() {
  const { count } = useContext(CountContext);
  console.log('CountDisplay rendered');
  return <div>Count: {count}</div>;
}

function DataDisplay() {
  const { data } = useContext(DataContext);
  console.log('DataDisplay rendered');
  return <div>Data: {data.value}</div>;
}
```

### Context Composition Pattern

```jsx
function Providers({ children }) {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LanguageProvider>
          <NotificationProvider>
            {children}
          </NotificationProvider>
        </LanguageProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

// Alternative: Helper function
function composeProviders(...providers) {
  return ({ children }) =>
    providers.reduceRight(
      (acc, Provider) => <Provider>{acc}</Provider>,
      children
    );
}

const AllProviders = composeProviders(
  ThemeProvider,
  AuthProvider,
  LanguageProvider,
  NotificationProvider
);

function App() {
  return (
    <AllProviders>
      <MyApp />
    </AllProviders>
  );
}
```

### TypeScript Context

```tsx
import { createContext, useContext, ReactNode } from 'react';

interface User {
  id: number;
  name: string;
  email: string;
}

interface AuthContextType {
  user: User | null;
  login: (credentials: { email: string; password: string }) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  
  const login = async (credentials: { email: string; password: string }) => {
    // Login logic
  };
  
  const logout = () => {
    setUser(null);
  };
  
  const value: AuthContextType = {
    user,
    login,
    logout,
    isAuthenticated: !!user
  };
  
  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  
  if (context === undefined) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  
  return context;
}
```

### Video Resources

- [useContext Tutorial](https://www.youtube.com/watch?v=5LrDIWkK_Bc) - Web Dev Simplified
- [React Context & Hooks](https://www.youtube.com/watch?v=35lXWvCuM8o) - Codevolution
- [Advanced Context Patterns](https://www.youtube.com/watch?v=3XaXKiXtNjw) - Jack Herrington

### Further Reading

- [useContext API Reference](https://react.dev/reference/react/useContext)
- [Passing Data Deeply with Context](https://react.dev/learn/passing-data-deeply-with-context)
- [Scaling Up with Reducer and Context](https://react.dev/learn/scaling-up-with-reducer-and-context)

---

## useReducer Hook

The `useReducer` hook is an alternative to `useState` for managing complex state logic. It's particularly useful when state updates depend on previous state or when you have multiple sub-values.

### Basic Usage

```jsx
import { useReducer } from 'react';

const initialState = { count: 0 };

function reducer(state, action) {
  switch (action.type) {
    case 'increment':
      return { count: state.count + 1 };
    case 'decrement':
      return { count: state.count - 1 };
    case 'reset':
      return initialState;
    default:
      throw new Error(`Unknown action: ${action.type}`);
  }
}

function Counter() {
  const [state, dispatch] = useReducer(reducer, initialState);
  
  return (
    <div>
      <p>Count: {state.count}</p>
      <button onClick={() => dispatch({ type: 'increment' })}>
        +
      </button>
      <button onClick={() => dispatch({ type: 'decrement' })}>
        -
      </button>
      <button onClick={() => dispatch({ type: 'reset' })}>
        Reset
      </button>
    </div>
  );
}

export default Counter;
```

### Reducer with Payload

```jsx
const initialState = {
  todos: [],
  filter: 'all'
};

function todoReducer(state, action) {
  switch (action.type) {
    case 'ADD_TODO':
      return {
        ...state,
        todos: [
          ...state.todos,
          {
            id: Date.now(),
            text: action.payload,
            completed: false
          }
        ]
      };
      
    case 'TOGGLE_TODO':
      return {
        ...state,
        todos: state.todos.map(todo =>
          todo.id === action.payload
            ? { ...todo, completed: !todo.completed }
            : todo
        )
      };
      
    case 'DELETE_TODO':
      return {
        ...state,
        todos: state.todos.filter(todo => todo.id !== action.payload)
      };
      
    case 'SET_FILTER':
      return {
        ...state,
        filter: action.payload
      };
      
    case 'CLEAR_COMPLETED':
      return {
        ...state,
        todos: state.todos.filter(todo => !todo.completed)
      };
      
    default:
      return state;
  }
}

function TodoApp() {
  const [state, dispatch] = useReducer(todoReducer, initialState);
  const [input, setInput] = useState('');
  
  function addTodo(e) {
    e.preventDefault();
    if (input.trim()) {
      dispatch({ type: 'ADD_TODO', payload: input });
      setInput('');
    }
  }
  
  const filteredTodos = state.todos.filter(todo => {
    if (state.filter === 'active') return !todo.completed;
    if (state.filter === 'completed') return todo.completed;
    return true;
  });
  
  return (
    <div>
      <form onSubmit={addTodo}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="What needs to be done?"
        />
        <button type="submit">Add</button>
      </form>
      
      <div>
        <button onClick={() => dispatch({ type: 'SET_FILTER', payload: 'all' })}>
          All
        </button>
        <button onClick={() => dispatch({ type: 'SET_FILTER', payload: 'active' })}>
          Active
        </button>
        <button onClick={() => dispatch({ type: 'SET_FILTER', payload: 'completed' })}>
          Completed
        </button>
      </div>
      
      <ul>
        {filteredTodos.map(todo => (
          <li key={todo.id}>
            <input
              type="checkbox"
              checked={todo.completed}
              onChange={() => dispatch({ type: 'TOGGLE_TODO', payload: todo.id })}
            />
            <span style={{
              textDecoration: todo.completed ? 'line-through' : 'none'
            }}>
              {todo.text}
            </span>
            <button onClick={() => dispatch({ type: 'DELETE_TODO', payload: todo.id })}>
              Delete
            </button>
          </li>
        ))}
      </ul>
      
      <button onClick={() => dispatch({ type: 'CLEAR_COMPLETED' })}>
        Clear Completed
      </button>
    </div>
  );
}
```

### Lazy Initialization

```jsx
function init(initialCount) {
  console.log('Expensive initialization');
  return { count: initialCount };
}

function Counter({ initialCount = 0 }) {
  // Third argument is initializer function
  const [state, dispatch] = useReducer(reducer, initialCount, init);
  
  function reducer(state, action) {
    switch (action.type) {
      case 'increment':
        return { count: state.count + 1 };
      case 'decrement':
        return { count: state.count - 1 };
      case 'reset':
        return init(action.payload);
      default:
        return state;
    }
  }
  
  return (
    <div>
      <p>Count: {state.count}</p>
      <button onClick={() => dispatch({ type: 'increment' })}>+</button>
      <button onClick={() => dispatch({ type: 'decrement' })}>-</button>
      <button onClick={() => dispatch({ type: 'reset', payload: 0 })}>Reset</button>
    </div>
  );
}
```

### Complex Form State

```jsx
const initialFormState = {
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
  agreedToTerms: false,
  errors: {},
  isSubmitting: false
};

function formReducer(state, action) {
  switch (action.type) {
    case 'SET_FIELD':
      return {
        ...state,
        [action.field]: action.value,
        errors: {
          ...state.errors,
          [action.field]: undefined
        }
      };
      
    case 'SET_ERRORS':
      return {
        ...state,
        errors: action.payload,
        isSubmitting: false
      };
      
    case 'START_SUBMIT':
      return {
        ...state,
        isSubmitting: true,
        errors: {}
      };
      
    case 'SUBMIT_SUCCESS':
      return initialFormState;
      
    case 'SUBMIT_ERROR':
      return {
        ...state,
        isSubmitting: false,
        errors: action.payload
      };
      
    default:
      return state;
  }
}

function RegistrationForm() {
  const [state, dispatch] = useReducer(formReducer, initialFormState);
  
  function handleChange(field) {
    return (e) => {
      const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      dispatch({ type: 'SET_FIELD', field, value });
    };
  }
  
  function validate() {
    const errors = {};
    
    if (!state.username) {
      errors.username = 'Username is required';
    } else if (state.username.length < 3) {
      errors.username = 'Username must be at least 3 characters';
    }
    
    if (!state.email) {
      errors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(state.email)) {
      errors.email = 'Email is invalid';
    }
    
    if (!state.password) {
      errors.password = 'Password is required';
    } else if (state.password.length < 8) {
      errors.password = 'Password must be at least 8 characters';
    }
    
    if (state.password !== state.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }
    
    if (!state.agreedToTerms) {
      errors.agreedToTerms = 'You must agree to the terms';
    }
    
    return errors;
  }
  
  async function handleSubmit(e) {
    e.preventDefault();
    
    const errors = validate();
    
    if (Object.keys(errors).length > 0) {
      dispatch({ type: 'SET_ERRORS', payload: errors });
      return;
    }
    
    dispatch({ type: 'START_SUBMIT' });
    
    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: state.username,
          email: state.email,
          password: state.password
        })
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        dispatch({ type: 'SUBMIT_ERROR', payload: errorData.errors });
      } else {
        dispatch({ type: 'SUBMIT_SUCCESS' });
        alert('Registration successful!');
      }
    } catch (error) {
      dispatch({
        type: 'SUBMIT_ERROR',
        payload: { general: 'Network error. Please try again.' }
      });
    }
  }
  
  return (
    <form onSubmit={handleSubmit}>
      <div>
        <input
          type="text"
          value={state.username}
          onChange={handleChange('username')}
          placeholder="Username"
        />
        {state.errors.username && <span>{state.errors.username}</span>}
      </div>
      
      <div>
        <input
          type="email"
          value={state.email}
          onChange={handleChange('email')}
          placeholder="Email"
        />
        {state.errors.email && <span>{state.errors.email}</span>}
      </div>
      
      <div>
        <input
          type="password"
          value={state.password}
          onChange={handleChange('password')}
          placeholder="Password"
        />
        {state.errors.password && <span>{state.errors.password}</span>}
      </div>
      
      <div>
        <input
          type="password"
          value={state.confirmPassword}
          onChange={handleChange('confirmPassword')}
          placeholder="Confirm Password"
        />
        {state.errors.confirmPassword && <span>{state.errors.confirmPassword}</span>}
      </div>
      
      <div>
        <label>
          <input
            type="checkbox"
            checked={state.agreedToTerms}
            onChange={handleChange('agreedToTerms')}
          />
          I agree to the terms and conditions
        </label>
        {state.errors.agreedToTerms && <span>{state.errors.agreedToTerms}</span>}
      </div>
      
      {state.errors.general && <div>{state.errors.general}</div>}
      
      <button type="submit" disabled={state.isSubmitting}>
        {state.isSubmitting ? 'Registering...' : 'Register'}
      </button>
    </form>
  );
}
```

### Action Creators

```jsx
// Action creators for better type safety and reusability
const actions = {
  increment: () => ({ type: 'INCREMENT' }),
  decrement: () => ({ type: 'DECREMENT' }),
  incrementBy: (amount) => ({ type: 'INCREMENT_BY', payload: amount }),
  reset: () => ({ type: 'RESET' })
};

function reducer(state, action) {
  switch (action.type) {
    case 'INCREMENT':
      return { count: state.count + 1 };
    case 'DECREMENT':
      return { count: state.count - 1 };
    case 'INCREMENT_BY':
      return { count: state.count + action.payload };
    case 'RESET':
      return { count: 0 };
    default:
      return state;
  }
}

function Counter() {
  const [state, dispatch] = useReducer(reducer, { count: 0 });
  
  return (
    <div>
      <p>Count: {state.count}</p>
      <button onClick={() => dispatch(actions.increment())}>+1</button>
      <button onClick={() => dispatch(actions.decrement())}>-1</button>
      <button onClick={() => dispatch(actions.incrementBy(5))}>+5</button>
      <button onClick={() => dispatch(actions.reset())}>Reset</button>
    </div>
  );
}
```

### Multiple Reducers

```jsx
function useMultipleReducers() {
  const [userState, userDispatch] = useReducer(userReducer, userInitialState);
  const [cartState, cartDispatch] = useReducer(cartReducer, cartInitialState);
  const [uiState, uiDispatch] = useReducer(uiReducer, uiInitialState);
  
  return {
    user: { state: userState, dispatch: userDispatch },
    cart: { state: cartState, dispatch: cartDispatch },
    ui: { state: uiState, dispatch: uiDispatch }
  };
}

function App() {
  const { user, cart, ui } = useMultipleReducers();
  
  return (
    <div>
      <UserProfile state={user.state} dispatch={user.dispatch} />
      <ShoppingCart state={cart.state} dispatch={cart.dispatch} />
      <ThemeToggle state={ui.state} dispatch={ui.dispatch} />
    </div>
  );
}
```

### Immer Integration

```jsx
import { useReducer } from 'react';
import { produce } from 'immer';

const initialState = {
  user: {
    name: 'John',
    address: {
      city: 'New York',
      zip: '10001'
    }
  },
  posts: []
};

function reducer(state, action) {
  return produce(state, draft => {
    switch (action.type) {
      case 'UPDATE_CITY':
        draft.user.address.city = action.payload;
        break;
        
      case 'ADD_POST':
        draft.posts.push(action.payload);
        break;
        
      case 'UPDATE_POST':
        const post = draft.posts.find(p => p.id === action.payload.id);
        if (post) {
          Object.assign(post, action.payload.updates);
        }
        break;
        
      default:
        break;
    }
  });
}

function UserManager() {
  const [state, dispatch] = useReducer(reducer, initialState);
  
  return (
    <div>
      <input
        value={state.user.address.city}
        onChange={e => dispatch({ type: 'UPDATE_CITY', payload: e.target.value })}
      />
    </div>
  );
}
```

### TypeScript useReducer

```tsx
import { useReducer } from 'react';

interface State {
  count: number;
  error: string | null;
  loading: boolean;
}

type Action =
  | { type: 'INCREMENT' }
  | { type: 'DECREMENT' }
  | { type: 'INCREMENT_BY'; payload: number }
  | { type: 'SET_ERROR'; payload: string }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'RESET' };

const initialState: State = {
  count: 0,
  error: null,
  loading: false
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'INCREMENT':
      return { ...state, count: state.count + 1 };
    case 'DECREMENT':
      return { ...state, count: state.count - 1 };
    case 'INCREMENT_BY':
      return { ...state, count: state.count + action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    case 'RESET':
      return initialState;
    default:
      // TypeScript ensures all cases are handled
      const exhaustiveCheck: never = action;
      return state;
  }
}

function Counter() {
  const [state, dispatch] = useReducer(reducer, initialState);
  
  return (
    <div>
      <p>Count: {state.count}</p>
      {state.error && <p>Error: {state.error}</p>}
      {state.loading && <p>Loading...</p>}
      
      <button onClick={() => dispatch({ type: 'INCREMENT' })}>+</button>
      <button onClick={() => dispatch({ type: 'DECREMENT' })}>-</button>
      <button onClick={() => dispatch({ type: 'INCREMENT_BY', payload: 5 })}>+5</button>
      <button onClick={() => dispatch({ type: 'RESET' })}>Reset</button>
    </div>
  );
}
```

### Video Resources

- [useReducer Tutorial](https://www.youtube.com/watch?v=kK_Wqx3RnHk) - Web Dev Simplified
- [useReducer vs useState](https://www.youtube.com/watch?v=o-nCM1857AQ) - Codevolution
- [Advanced useReducer](https://www.youtube.com/watch?v=rgp_iCVS8ys) - Jack Herrington

### Further Reading

- [useReducer API Reference](https://react.dev/reference/react/useReducer)
- [Extracting State Logic into a Reducer](https://react.dev/learn/extracting-state-logic-into-a-reducer)
- [Scaling Up with Reducer and Context](https://react.dev/learn/scaling-up-with-reducer-and-context)

---

## useCallback Hook

The `useCallback` hook returns a memoized callback function. It's useful for optimizing performance by preventing unnecessary re-renders of child components that depend on reference equality.

### Basic Usage

```jsx
import { useState, useCallback } from 'react';

function ParentComponent() {
  const [count, setCount] = useState(0);
  const [otherState, setOtherState] = useState(0);
  
  // ❌ WRONG: Creates new function on every render
  const incrementWrong = () => {
    setCount(c => c + 1);
  };
  
  // ✅ CORRECT: Memoized callback
  const increment = useCallback(() => {
    setCount(c => c + 1);
  }, []); // Empty deps = never changes
  
  return (
    <div>
      <p>Count: {count}</p>
      <p>Other: {otherState}</p>
      <ChildComponent onClick={increment} />
      <button onClick={() => setOtherState(o => o + 1)}>
        Update Other
      </button>
    </div>
  );
}

const ChildComponent = React.memo(({ onClick }) => {
  console.log('ChildComponent rendered');
  return <button onClick={onClick}>Increment</button>;
});
```

### Dependencies Array

```jsx
function SearchComponent() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [results, setResults] = useState([]);
  
  // Recreates when query or category changes
  const search = useCallback(async () => {
    const response = await fetch(
      `/api/search?q=${query}&category=${category}`
    );
    const data = await response.json();
    setResults(data);
  }, [query, category]);
  
  // This function never changes
  const clearSearch = useCallback(() => {
    setQuery('');
    setResults([]);
  }, []);
  
  return (
    <div>
      <input
        value={query}
        onChange={e => setQuery(e.target.value)}
      />
      <select value={category} onChange={e => setCategory(e.target.value)}>
        <option value="all">All</option>
        <option value="products">Products</option>
        <option value="articles">Articles</option>
      </select>
      <button onClick={search}>Search</button>
      <button onClick={clearSearch}>Clear</button>
      <ResultsList results={results} />
    </div>
  );
}
```

### Event Handlers

```jsx
function FormComponent() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    message: ''
  });
  
  const handleChange = useCallback((field) => {
    return (e) => {
      setFormData(prev => ({
        ...prev,
        [field]: e.target.value
      }));
    };
  }, []); // Doesn't depend on formData
  
  const handleSubmit = useCallback((e) => {
    e.preventDefault();
    console.log('Submitting:', formData);
  }, [formData]); // Depends on formData
  
  return (
    <form onSubmit={handleSubmit}>
      <input
        value={formData.name}
        onChange={handleChange('name')}
        placeholder="Name"
      />
      <input
        value={formData.email}
        onChange={handleChange('email')}
        placeholder="Email"
      />
      <textarea
        value={formData.message}
        onChange={handleChange('message')}
        placeholder="Message"
      />
      <button type="submit">Submit</button>
    </form>
  );
}
```

### With useEffect

```jsx
function DataFetcher({ userId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/users/${userId}`);
      const result = await response.json();
      setData(result);
    } catch (error) {
      console.error('Fetch failed:', error);
    } finally {
      setLoading(false);
    }
  }, [userId]);
  
  useEffect(() => {
    fetchData();
  }, [fetchData]); // fetchData is stable unless userId changes
  
  const refetch = useCallback(() => {
    fetchData();
  }, [fetchData]);
  
  if (loading) return <div>Loading...</div>;
  
  return (
    <div>
      <pre>{JSON.stringify(data, null, 2)}</pre>
      <button onClick={refetch}>Refetch</button>
    </div>
  );
}
```

### Passing Callbacks to Children

```jsx
function TodoList() {
  const [todos, setTodos] = useState([]);
  
  const addTodo = useCallback((text) => {
    setTodos(prev => [...prev, { id: Date.now(), text, done: false }]);
  }, []);
  
  const toggleTodo = useCallback((id) => {
    setTodos(prev =>
      prev.map(todo =>
        todo.id === id ? { ...todo, done: !todo.done } : todo
      )
    );
  }, []);
  
  const deleteTodo = useCallback((id) => {
    setTodos(prev => prev.filter(todo => todo.id !== id));
  }, []);
  
  return (
    <div>
      <TodoInput onAdd={addTodo} />
      {todos.map(todo => (
        <TodoItem
          key={todo.id}
          todo={todo}
          onToggle={toggleTodo}
          onDelete={deleteTodo}
        />
      ))}
    </div>
  );
}

const TodoInput = React.memo(({ onAdd }) => {
  const [text, setText] = useState('');
  
  const handleSubmit = (e) => {
    e.preventDefault();
    if (text.trim()) {
      onAdd(text);
      setText('');
    }
  };
  
  return (
    <form onSubmit={handleSubmit}>
      <input
        value={text}
        onChange={e => setText(e.target.value)}
      />
      <button type="submit">Add</button>
    </form>
  );
});

const TodoItem = React.memo(({ todo, onToggle, onDelete }) => {
  console.log('TodoItem rendered:', todo.id);
  
  return (
    <div>
      <input
        type="checkbox"
        checked={todo.done}
        onChange={() => onToggle(todo.id)}
      />
      <span>{todo.text}</span>
      <button onClick={() => onDelete(todo.id)}>Delete</button>
    </div>
  );
});
```

### Debounced Callback

```jsx
import { useState, useCallback, useRef, useEffect } from 'react';

function useDebounce(callback, delay) {
  const timeoutRef = useRef(null);
  const callbackRef = useRef(callback);
  
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);
  
  return useCallback((...args) => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    
    timeoutRef.current = setTimeout(() => {
      callbackRef.current(...args);
    }, delay);
  }, [delay]);
}

function SearchInput() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  
  const search = useCallback(async (searchQuery) => {
    if (!searchQuery) {
      setResults([]);
      return;
    }
    
    const response = await fetch(`/api/search?q=${searchQuery}`);
    const data = await response.json();
    setResults(data);
  }, []);
  
  const debouncedSearch = useDebounce(search, 500);
  
  const handleChange = useCallback((e) => {
    const value = e.target.value;
    setQuery(value);
    debouncedSearch(value);
  }, [debouncedSearch]);
  
  return (
    <div>
      <input
        value={query}
        onChange={handleChange}
        placeholder="Search..."
      />
      <ul>
        {results.map(result => (
          <li key={result.id}>{result.title}</li>
        ))}
      </ul>
    </div>
  );
}
```

### Throttled Callback

```jsx
function useThrottle(callback, delay) {
  const lastRan = useRef(Date.now());
  const timeoutRef = useRef(null);
  const callbackRef = useRef(callback);
  
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);
  
  return useCallback((...args) => {
    const now = Date.now();
    
    if (now - lastRan.current >= delay) {
      callbackRef.current(...args);
      lastRan.current = now;
    } else {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      
      timeoutRef.current = setTimeout(() => {
        callbackRef.current(...args);
        lastRan.current = Date.now();
      }, delay - (now - lastRan.current));
    }
  }, [delay]);
}

function ScrollTracker() {
  const [scrollY, setScrollY] = useState(0);
  
  const handleScroll = useCallback(() => {
    setScrollY(window.scrollY);
  }, []);
  
  const throttledScroll = useThrottle(handleScroll, 200);
  
  useEffect(() => {
    window.addEventListener('scroll', throttledScroll);
    return () => window.removeEventListener('scroll', throttledScroll);
  }, [throttledScroll]);
  
  return <div>Scroll Y: {scrollY}px</div>;
}
```

### useCallback vs useMemo

```jsx
function Example() {
  const [count, setCount] = useState(0);
  
  // useCallback: Memoizes the function itself
  const increment = useCallback(() => {
    setCount(c => c + 1);
  }, []);
  
  // useMemo: Memoizes the function's return value
  const expensiveValue = useMemo(() => {
    return computeExpensiveValue(count);
  }, [count]);
  
  // These are equivalent:
  const callback1 = useCallback(() => doSomething(), []);
  const callback2 = useMemo(() => () => doSomething(), []);
  
  return (
    <div>
      <p>Count: {count}</p>
      <p>Expensive: {expensiveValue}</p>
      <button onClick={increment}>Increment</button>
    </div>
  );
}
```

### TypeScript useCallback

```tsx
import { useCallback, useState } from 'react';

interface User {
  id: number;
  name: string;
}

function UserManager() {
  const [users, setUsers] = useState<User[]>([]);
  
  // Type inference works
  const addUser = useCallback((user: User) => {
    setUsers(prev => [...prev, user]);
  }, []);
  
  // Explicit typing
  const removeUser = useCallback<(id: number) => void>((id) => {
    setUsers(prev => prev.filter(u => u.id !== id));
  }, []);
  
  // With event handler
  const handleSubmit = useCallback<React.FormEventHandler<HTMLFormElement>>((e) => {
    e.preventDefault();
    // Handle form submission
  }, []);
  
  return (
    <div>
      <form onSubmit={handleSubmit}>
        {/* Form fields */}
      </form>
      <UserList users={users} onRemove={removeUser} />
    </div>
  );
}
```

### Common Pitfalls

```jsx
function Pitfalls() {
  const [count, setCount] = useState(0);
  
  // ❌ WRONG: Referencing state in dependencies
  const increment = useCallback(() => {
    setCount(count + 1); // Uses stale count
  }, []); // Missing count dependency
  
  // ✅ CORRECT: Use functional update
  const incrementCorrect = useCallback(() => {
    setCount(c => c + 1);
  }, []);
  
  // ❌ WRONG: Object/array in dependencies
  const obj = { value: count };
  const logObject = useCallback(() => {
    console.log(obj);
  }, [obj]); // obj is new on every render
  
  // ✅ CORRECT: Depend on primitive values
  const logCount = useCallback(() => {
    console.log({ value: count });
  }, [count]);
  
  return null;
}
```

### Video Resources

- [useCallback Tutorial](https://www.youtube.com/watch?v=_AyFP5s69N4) - Web Dev Simplified
- [useCallback Explained](https://www.youtube.com/watch?v=MxIPQZ64x0I) - Codevolution
- [When to useCallback](https://www.youtube.com/watch?v=o-alRbk_zP0) - Jack Herrington

### Further Reading

- [useCallback API Reference](https://react.dev/reference/react/useCallback)
- [Performance Optimization](https://react.dev/learn/render-and-commit#optimizing-performance)
- [Referencing Values with Refs](https://react.dev/learn/referencing-values-with-refs)

---

## useMemo Hook

The `useMemo` hook returns a memoized value. It only recomputes the memoized value when one of its dependencies changes, preventing expensive calculations on every render.

### Basic Usage

```jsx
import { useState, useMemo } from 'react';

function ExpensiveComponent({ items }) {
  const [filter, setFilter] = useState('');
  
  // ❌ WRONG: Expensive calculation on every render
  const filteredItems = items.filter(item =>
    item.name.toLowerCase().includes(filter.toLowerCase())
  );
  
  // ✅ CORRECT: Only recalculates when dependencies change
  const filteredItemsMemo = useMemo(() => {
    console.log('Filtering items...');
    return items.filter(item =>
      item.name.toLowerCase().includes(filter.toLowerCase())
    );
  }, [items, filter]);
  
  return (
    <div>
      <input
        value={filter}
        onChange={e => setFilter(e.target.value)}
        placeholder="Filter items..."
      />
      <ul>
        {filteredItemsMemo.map(item => (
          <li key={item.id}>{item.name}</li>
        ))}
      </ul>
    </div>
  );
}
```

### Expensive Calculations

```jsx
function fibonacci(n) {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}

function FibonacciCalculator() {
  const [number, setNumber] = useState(10);
  const [count, setCount] = useState(0);
  
  // Without useMemo: Recalculates on every render (even when count changes)
  const fibResult = fibonacci(number); // SLOW!
  
  // With useMemo: Only recalculates when number changes
  const fibResultMemo = useMemo(() => {
    console.log('Calculating fibonacci...');
    return fibonacci(number);
  }, [number]);
  
  return (
    <div>
      <input
        type="number"
        value={number}
        onChange={e => setNumber(Number(e.target.value))}
      />
      <p>Fibonacci({number}) = {fibResultMemo}</p>
      
      <button onClick={() => setCount(c => c + 1)}>
        Count: {count}
      </button>
    </div>
  );
}
```

### Memoizing Objects

```jsx
function UserProfile({ userId }) {
  const [userData, setUserData] = useState(null);
  
  // ❌ WRONG: New object on every render breaks reference equality
  const options = { userId, includeDetails: true };
  
  // ✅ CORRECT: Stable object reference
  const optionsMemo = useMemo(() => ({
    userId,
    includeDetails: true
  }), [userId]);
  
  useEffect(() => {
    fetchUser(optionsMemo).then(setUserData);
  }, [optionsMemo]); // Only refetches when userId changes
  
  return <div>{userData?.name}</div>;
}
```

### Memoizing Arrays

```jsx
function ProductList({ products, selectedCategory }) {
  // ❌ WRONG: Creates new array on every render
  const filteredProducts = products.filter(p => p.category === selectedCategory);
  
  // ✅ CORRECT: Memoized array
  const filteredProductsMemo = useMemo(() => {
    return products.filter(p => p.category === selectedCategory);
  }, [products, selectedCategory]);
  
  // Memoized sorted array
  const sortedProducts = useMemo(() => {
    return [...filteredProductsMemo].sort((a, b) => a.price - b.price);
  }, [filteredProductsMemo]);
  
  return (
    <ul>
      {sortedProducts.map(product => (
        <ProductCard key={product.id} product={product} />
      ))}
    </ul>
  );
}

const ProductCard = React.memo(({ product }) => {
  console.log('ProductCard rendered:', product.id);
  return (
    <li>
      {product.name} - ${product.price}
    </li>
  );
});
```

### Complex Derived State

```jsx
function ShoppingCart({ items }) {
  const cartStats = useMemo(() => {
    const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const tax = subtotal * 0.1;
    const shipping = subtotal > 100 ? 0 : 10;
    const total = subtotal + tax + shipping;
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    
    return { subtotal, tax, shipping, total, itemCount };
  }, [items]);
  
  return (
    <div>
      <h2>Cart Summary</h2>
      <p>Items: {cartStats.itemCount}</p>
      <p>Subtotal: ${cartStats.subtotal.toFixed(2)}</p>
      <p>Tax: ${cartStats.tax.toFixed(2)}</p>
      <p>Shipping: ${cartStats.shipping.toFixed(2)}</p>
      <p><strong>Total: ${cartStats.total.toFixed(2)}</strong></p>
    </div>
  );
}
```

### Memoizing Context Value

```jsx
import { createContext, useMemo, useState } from 'react';

const DataContext = createContext();

function DataProvider({ children }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  
  // ❌ WRONG: New object on every render causes all consumers to re-render
  const value = { data, setData, loading, setLoading };
  
  // ✅ CORRECT: Stable reference
  const valueMemo = useMemo(() => ({
    data,
    setData,
    loading,
    setLoading
  }), [data, loading]);
  
  return (
    <DataContext.Provider value={valueMemo}>
      {children}
    </DataContext.Provider>
  );
}
```

### Filtering and Searching

```jsx
function SearchableList({ items }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [filterCategory, setFilterCategory] = useState('all');
  
  const processedItems = useMemo(() => {
    console.log('Processing items...');
    
    let result = [...items];
    
    // Filter by category
    if (filterCategory !== 'all') {
      result = result.filter(item => item.category === filterCategory);
    }
    
    // Search
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(item =>
        item.name.toLowerCase().includes(term) ||
        item.description.toLowerCase().includes(term)
      );
    }
    
    // Sort
    result.sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      } else if (sortBy === 'price') {
        return a.price - b.price;
      } else if (sortBy === 'date') {
        return new Date(b.createdAt) - new Date(a.createdAt);
      }
      return 0;
    });
    
    return result;
  }, [items, searchTerm, sortBy, filterCategory]);
  
  return (
    <div>
      <input
        value={searchTerm}
        onChange={e => setSearchTerm(e.target.value)}
        placeholder="Search..."
      />
      
      <select value={sortBy} onChange={e => setSortBy(e.target.value)}>
        <option value="name">Name</option>
        <option value="price">Price</option>
        <option value="date">Date</option>
      </select>
      
      <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)}>
        <option value="all">All Categories</option>
        <option value="electronics">Electronics</option>
        <option value="books">Books</option>
        <option value="clothing">Clothing</option>
      </select>
      
      <p>Showing {processedItems.length} of {items.length} items</p>
      
      <ul>
        {processedItems.map(item => (
          <li key={item.id}>
            {item.name} - ${item.price}
          </li>
        ))}
      </ul>
    </div>
  );
}
```

### Pagination

```jsx
function PaginatedList({ items, itemsPerPage = 10 }) {
  const [currentPage, setCurrentPage] = useState(1);
  
  const pagination = useMemo(() => {
    const totalPages = Math.ceil(items.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const currentItems = items.slice(startIndex, endIndex);
    
    return {
      currentItems,
      totalPages,
      currentPage,
      hasNext: currentPage < totalPages,
      hasPrev: currentPage > 1
    };
  }, [items, currentPage, itemsPerPage]);
  
  return (
    <div>
      <ul>
        {pagination.currentItems.map(item => (
          <li key={item.id}>{item.name}</li>
        ))}
      </ul>
      
      <div>
        <button
          onClick={() => setCurrentPage(p => p - 1)}
          disabled={!pagination.hasPrev}
        >
          Previous
        </button>
        
        <span>
          Page {pagination.currentPage} of {pagination.totalPages}
        </span>
        
        <button
          onClick={() => setCurrentPage(p => p + 1)}
          disabled={!pagination.hasNext}
        >
          Next
        </button>
      </div>
    </div>
  );
}
```

### useMemo with Custom Hooks

```jsx
function useFilteredData(data, filters) {
  return useMemo(() => {
    return data.filter(item => {
      return Object.entries(filters).every(([key, value]) => {
        if (!value) return true;
        return item[key] === value;
      });
    });
  }, [data, filters]);
}

function useSortedData(data, sortConfig) {
  return useMemo(() => {
    if (!sortConfig.key) return data;
    
    return [...data].sort((a, b) => {
      const aVal = a[sortConfig.key];
      const bVal = b[sortConfig.key];
      
      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [data, sortConfig]);
}

function DataTable({ data }) {
  const [filters, setFilters] = useState({});
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  
  const filteredData = useFilteredData(data, filters);
  const sortedData = useSortedData(filteredData, sortConfig);
  
  return (
    <table>
      <tbody>
        {sortedData.map(row => (
          <tr key={row.id}>
            <td>{row.name}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

### When NOT to Use useMemo

```jsx
function BadExamples() {
  const [count, setCount] = useState(0);
  
  // ❌ WRONG: Unnecessary for simple calculations
  const doubled = useMemo(() => count * 2, [count]);
  
  // ✅ CORRECT: Just calculate directly
  const doubledCorrect = count * 2;
  
  // ❌ WRONG: Premature optimization
  const name = useMemo(() => 'John', []); // Just use a constant!
  
  // ❌ WRONG: More expensive than the calculation itself
  const sum = useMemo(() => 1 + 1, []); // Memoization overhead > calculation
  
  return null;
}
```

### TypeScript useMemo

```tsx
import { useMemo } from 'react';

interface Product {
  id: number;
  name: string;
  price: number;
  category: string;
}

interface CartStats {
  total: number;
  itemCount: number;
  categories: Set<string>;
}

function ShoppingCart({ products }: { products: Product[] }) {
  // Type is inferred
  const stats = useMemo(() => {
    const total = products.reduce((sum, p) => sum + p.price, 0);
    const itemCount = products.length;
    const categories = new Set(products.map(p => p.category));
    
    return { total, itemCount, categories };
  }, [products]);
  
  // Explicit typing
  const sortedProducts = useMemo<Product[]>(() => {
    return [...products].sort((a, b) => a.price - b.price);
  }, [products]);
  
  return (
    <div>
      <p>Items: {stats.itemCount}</p>
      <p>Total: ${stats.total}</p>
      <p>Categories: {stats.categories.size}</p>
    </div>
  );
}
```

### Video Resources

- [useMemo Tutorial](https://www.youtube.com/watch?v=THL1OPn72vo) - Web Dev Simplified
- [useMemo Explained](https://www.youtube.com/watch?v=vpE9I_eqHdM) - Codevolution
- [When to useMemo and useCallback](https://www.youtube.com/watch?v=o-alRbk_zP0) - Jack Herrington

### Further Reading

- [useMemo API Reference](https://react.dev/reference/react/useMemo)
- [Performance Optimization](https://react.dev/learn/render-and-commit)
- [You Might Not Need useMemo](https://kentcdodds.com/blog/usememo-and-usecallback)