import { BookOpenIcon, HomeIcon, InfoIcon, MessageIcon } from './icons';

const ITEMS = [
  { id: 'home', label: 'Home', Icon: HomeIcon },
  { id: 'courses', label: 'Courses', Icon: BookOpenIcon },
  { id: 'about', label: 'About', Icon: InfoIcon },
  { id: 'contact', label: 'Contact', Icon: MessageIcon },
];

export default function BottomNav({ activeId, onNavigate, onContact }) {
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t md:hidden border-stone-200 bg-white/90 pb-safe backdrop-blur-lg"
    >
      <div className="mx-auto grid max-w-md grid-cols-4">
        {ITEMS.map(({ id, label, Icon }) => {
          const isContact = id === 'contact';
          const active = !isContact && activeId === id;

          return (
            <button
              key={id}
              onClick={isContact ? onContact : () => onNavigate(id)}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              aria-haspopup={isContact ? 'dialog' : undefined}
              className="tap-target relative flex min-h-[56px] flex-col items-center justify-center gap-1"
            >
              <span
                className={`absolute top-1.5 h-1 w-8 rounded-full transition ${
                  active ? 'bg-blue-600' : 'bg-transparent'
                }`}
                aria-hidden="true"
              />
              <Icon
                className={`h-6 w-6 transition ${active ? 'text-blue-600' : 'text-stone-400'}`}
              />
              <span
                className={`text-[11px] font-bold ${active ? 'text-blue-600' : 'text-stone-500'}`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}