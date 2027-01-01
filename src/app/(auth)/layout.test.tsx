import { afterEach, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import AuthLayout from "./layout";

afterEach(() => window.sessionStorage.clear());

it("hält auf jeder Anmeldeseite einen mitgebrachten Text für den Chat fest", () => {
  window.history.replaceState(null, "", "/login#idea=Brief");
  render(<AuthLayout>Formular</AuthLayout>);
  expect(screen.getByText("Formular")).toBeInTheDocument();
  expect(window.sessionStorage.getItem("pp-idea")).toContain("Brief");
});
