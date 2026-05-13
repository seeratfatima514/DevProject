import Link from 'next/link';
import styles from '../styles/Header.module.css';

const Header = () => {
  return (
    <header className={styles.header}>
      <div className={styles.container}>
        <Link href="/" className={styles.labButton}>
          <i className="fas fa-flask"></i>
          <span>ABC Lab</span>
        </Link>
      </div>
    </header>
  );
};

export default Header;