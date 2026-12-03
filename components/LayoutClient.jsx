"use client";

import React from "react";
import NavBar from "./NavBar/page";
import Footer from "../containers/Footer/page";
import styles from "../styles/components/Layout.module.scss";
import ThemeSwitcher from "@/app/_components/ThemeSwitcher";

export default function LayoutClient({ children }) {
  return (
    <ThemeSwitcher>
      <div className={styles.layoutContainer}>
        <NavBar />
        <div data-pagina id="main-content" className={styles.mainContent}>
          {children}
        </div>
        <Footer />
      </div>
    </ThemeSwitcher>
  );
}
