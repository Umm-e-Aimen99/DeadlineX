import Icon from './Icon.jsx';

// The DeadlineX logo: a gradient square with a check mark + the name
export default function Logo({ dark = false }) {
  return (
    <div className="logo">
      <span className="logo-mark"><Icon name="check" size={18} /></span>
      <span className="logo-text" style={{ color: dark ? '#fff' : undefined }}>
        Deadline<b>X</b>
      </span>
    </div>
  );
}
