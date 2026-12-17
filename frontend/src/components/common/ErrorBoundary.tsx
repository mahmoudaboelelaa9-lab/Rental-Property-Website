import React from "react";
import { errorMonitoring } from "../../utils/errorMonitoring";
import styles from "./ErrorBoundary.module.css";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: React.ErrorInfo): void {
    errorMonitoring.captureException(error, {
      componentStack: info.componentStack?.slice(0, 600),
    });
  }

  private handleReset = (): void => {
    this.setState({ hasError: false });
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  public render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className={styles.wrapper} role="alert">
          <h2 className={styles.title}>
            {this.props.fallbackTitle || "Something unexpected occurred"}
          </h2>
          <p className={styles.message}>
            This view encountered an unexpected rendering error. You can retry displaying this
            section or reload the application.
          </p>
          <div className={styles.actions}>
            <button type="button" className="btn btn-primary" onClick={this.handleReset}>
              Try Again
            </button>
            <button type="button" className="btn btn-outline" onClick={this.handleReload}>
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
