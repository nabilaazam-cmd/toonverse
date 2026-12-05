// What a list shows when it has nothing in it yet (Task 4.9), for example
// "You have no series yet." with a "Create your first series" button (wireframe 03).
// message:     the main sentence.
// description: optional extra help under it.
// icon:        optional picture (the wireframes' illustration placeholder); hidden from screen
//              readers because the message already says everything.
// action:      optional ready-made element, shown exactly as given, for example
//              <Button onClick={openModal}>Create your first series</Button> or
//              <Link to="/">Browse Discover</Link>. Lists with nothing to do leave it out
//              ("Nothing published yet.").

export default function EmptyState({ message, description, icon, action, className = '' }) {
  return (
    <div
      className={`flex flex-col items-center gap-3 rounded border border-dashed border-muted/50 px-6 py-10 text-center ${className}`}
    >
      {icon && (
        <div aria-hidden="true" className="text-muted">
          {icon}
        </div>
      )}
      <p className="text-base font-semibold text-ink">{message}</p>
      {description && <p className="max-w-prose text-sm text-muted">{description}</p>}
      {action}
    </div>
  );
}
