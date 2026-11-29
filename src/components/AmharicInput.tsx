import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {Keyboard} from 'lucide-react';
import {applyAmharicKeystroke, containsEthiopic} from '../utils/amharicKeyboard';

export type TypingMode = 'system' | 'phonetic';

const STORAGE_KEY = 'ada_typing_mode_v1';

interface AmharicTypingContextValue {
  mode: TypingMode;
  setMode: (mode: TypingMode) => void;
  toggleMode: () => void;
}

const AmharicTypingContext = createContext<AmharicTypingContextValue>({
  mode: 'system',
  setMode: () => {},
  toggleMode: () => {},
});

export const AmharicTypingProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  // Default to 'system' so users with a PC Amharic keyboard / OS IME (Windows Amharic,
  // Power Ge'ez, Keyman, GeezIME) type directly without double conversion.
  const [mode, setModeState] = useState<TypingMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'phonetic' ? 'phonetic' : 'system';
    } catch {
      return 'system';
    }
  });

  const setMode = useCallback((next: TypingMode) => {
    setModeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage failure
    }
  }, []);

  const toggleMode = useCallback(() => {
    setMode(mode === 'system' ? 'phonetic' : 'system');
  }, [mode, setMode]);

  return (
    <AmharicTypingContext.Provider value={{mode, setMode, toggleMode}}>
      {children}
    </AmharicTypingContext.Provider>
  );
};

export function useAmharicTyping() {
  return useContext(AmharicTypingContext);
}

export const AmharicKeyboardToggle: React.FC<{compact?: boolean}> = ({compact = false}) => {
  const {mode, toggleMode} = useAmharicTyping();
  const isPhonetic = mode === 'phonetic';

  return (
    <button
      type="button"
      onClick={toggleMode}
      title={
        isPhonetic
          ? 'Built-in Phonetic Amharic active (click to switch to PC Keyboard / OS IME pass-through)'
          : 'PC Keyboard / OS IME mode active (works with Power Ge’ez, Keyman, Windows Amharic). Click to enable built-in phonetic Amharic.'
      }
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
        isPhonetic
          ? 'border-[#034EA2] bg-[#0B2C5D] text-amber-300 shadow-xs dark:border-sky-500 dark:bg-[#034EA2]'
          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
      }`}
    >
      <Keyboard className="h-3.5 w-3.5 shrink-0" />
      <span>{isPhonetic ? 'አማ Phonetic' : compact ? 'PC IME' : 'PC Keyboard'}</span>
    </button>
  );
};

function isModifierOrNonPrintableKey(e: React.KeyboardEvent): boolean {
  return (
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.key === 'Process' ||
    e.key === 'Dead' ||
    e.key === 'Unidentified' ||
    e.key.length !== 1
  );
}

interface AmharicTextInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value: string;
  onValueChange: (value: string) => void;
  disableAmharic?: boolean;
}

export const AmharicTextInput: React.FC<AmharicTextInputProps> = ({
  value,
  onValueChange,
  disableAmharic = false,
  onKeyDown,
  onCompositionStart,
  onCompositionUpdate,
  onCompositionEnd,
  ...rest
}) => {
  const {mode} = useAmharicTyping();
  const inputRef = useRef<HTMLInputElement>(null);
  const isComposingRef = useRef(false);
  const [composingValue, setComposingValue] = useState<string | null>(null);
  const pendingCaretRef = useRef<number | null>(null);

  useEffect(() => {
    if (pendingCaretRef.current !== null && inputRef.current) {
      const pos = pendingCaretRef.current;
      pendingCaretRef.current = null;
      try {
        inputRef.current.setSelectionRange(pos, pos);
      } catch {
        // ignore selection error on unsupported input types
      }
    }
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (disableAmharic || mode !== 'phonetic') return;
    if (isComposingRef.current || e.nativeEvent.isComposing) return;
    if (isModifierOrNonPrintableKey(e)) return;
    if (containsEthiopic(e.key)) return;

    const el = inputRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const res = applyAmharicKeystroke(value, start, end, e.key);
    if (res.handled) {
      e.preventDefault();
      pendingCaretRef.current = res.nextCaret;
      onValueChange(res.nextValue);
    }
  };

  const handleCompositionStart = (e: React.CompositionEvent<HTMLInputElement>) => {
    isComposingRef.current = true;
    setComposingValue(e.currentTarget.value);
    onCompositionStart?.(e);
  };

  const handleCompositionUpdate = (e: React.CompositionEvent<HTMLInputElement>) => {
    setComposingValue(e.currentTarget.value);
    onCompositionUpdate?.(e);
  };

  const handleCompositionEnd = (e: React.CompositionEvent<HTMLInputElement>) => {
    isComposingRef.current = false;
    setComposingValue(null);
    onValueChange(e.currentTarget.value);
    onCompositionEnd?.(e);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    if (isComposingRef.current || (e.nativeEvent as InputEvent)?.isComposing) {
      setComposingValue(next);
      return;
    }
    setComposingValue(null);
    onValueChange(next);
  };

  return (
    <input
      {...rest}
      ref={inputRef}
      value={composingValue !== null ? composingValue : value}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      onCompositionStart={handleCompositionStart}
      onCompositionUpdate={handleCompositionUpdate}
      onCompositionEnd={handleCompositionEnd}
    />
  );
};

interface AmharicTextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> {
  value: string;
  onValueChange: (value: string) => void;
  disableAmharic?: boolean;
}

export const AmharicTextarea: React.FC<AmharicTextareaProps> = ({
  value,
  onValueChange,
  disableAmharic = false,
  onKeyDown,
  onCompositionStart,
  onCompositionUpdate,
  onCompositionEnd,
  ...rest
}) => {
  const {mode} = useAmharicTyping();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isComposingRef = useRef(false);
  const [composingValue, setComposingValue] = useState<string | null>(null);
  const pendingCaretRef = useRef<number | null>(null);

  useEffect(() => {
    if (pendingCaretRef.current !== null && textareaRef.current) {
      const pos = pendingCaretRef.current;
      pendingCaretRef.current = null;
      try {
        textareaRef.current.setSelectionRange(pos, pos);
      } catch {
        // ignore selection error
      }
    }
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (disableAmharic || mode !== 'phonetic') return;
    if (isComposingRef.current || e.nativeEvent.isComposing) return;
    if (isModifierOrNonPrintableKey(e)) return;
    if (containsEthiopic(e.key)) return;

    const el = textareaRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const res = applyAmharicKeystroke(value, start, end, e.key);
    if (res.handled) {
      e.preventDefault();
      pendingCaretRef.current = res.nextCaret;
      onValueChange(res.nextValue);
    }
  };

  const handleCompositionStart = (e: React.CompositionEvent<HTMLTextAreaElement>) => {
    isComposingRef.current = true;
    setComposingValue(e.currentTarget.value);
    onCompositionStart?.(e);
  };

  const handleCompositionUpdate = (e: React.CompositionEvent<HTMLTextAreaElement>) => {
    setComposingValue(e.currentTarget.value);
    onCompositionUpdate?.(e);
  };

  const handleCompositionEnd = (e: React.CompositionEvent<HTMLTextAreaElement>) => {
    isComposingRef.current = false;
    setComposingValue(null);
    onValueChange(e.currentTarget.value);
    onCompositionEnd?.(e);
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const next = e.target.value;
    if (isComposingRef.current || (e.nativeEvent as InputEvent)?.isComposing) {
      setComposingValue(next);
      return;
    }
    setComposingValue(null);
    onValueChange(next);
  };

  return (
    <textarea
      {...rest}
      ref={textareaRef}
      value={composingValue !== null ? composingValue : value}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      onCompositionStart={handleCompositionStart}
      onCompositionUpdate={handleCompositionUpdate}
      onCompositionEnd={handleCompositionEnd}
    />
  );
};
