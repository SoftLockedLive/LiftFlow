import { Html, Head, Main, NextScript } from "next/document";
import { colorModeScript } from "../lib/colorMode";

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <meta name="application-name" content="LiftFlow" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black" />
        <meta name="apple-mobile-web-app-title" content="LiftFlow" />
        <meta name="description" content="LiftFlow workout tracking app" />
        <meta name="format-detection" content="telephone=no" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="theme-color" content="#0a0b0d" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="manifest" href="/manifest.webmanifest" />
        {/* Sets data-theme on <html> before first paint; see lib/colorMode.js. */}
        <script dangerouslySetInnerHTML={{ __html: colorModeScript }} />
      </Head>
      <body className="antialiased">
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
