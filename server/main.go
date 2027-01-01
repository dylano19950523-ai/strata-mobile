// strata-server collects quotes for the STRATA app: it holds the API keys,
// caches prices so sources stay within their free limits, and records a daily
// price history. It listens on localhost; `tailscale serve` exposes it to your
// own devices over HTTPS.
package main

import (
	"context"
	"encoding/json"
	"flag"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

func main() {
	addr := flag.String("addr", "127.0.0.1:8787", "listen address")
	data := flag.String("data", defaultDataPath(), "file holding the last prices and the daily history")
	flag.Parse()

	store, err := OpenStore(*data)
	if err != nil {
		log.Fatal(err)
	}

	cgKey := os.Getenv("COINGECKO_API_KEY")
	if cgKey == "" {
		log.Print("COINGECKO_API_KEY not set: crypto works, but is often rate limited")
	}
	sources := []Source{
		twse("https://openapi.twse.com.tw"),
		exchangeRate("https://open.er-api.com"),
		coingecko("https://api.coingecko.com", cgKey),
	}
	if key := os.Getenv("FINNHUB_API_KEY"); key != "" {
		sources = append(sources, finnhub("https://finnhub.io", key))
	} else {
		log.Print("FINNHUB_API_KEY not set: no US stock prices")
	}
	for _, s := range sources {
		go poll(context.Background(), store, s)
	}

	log.Printf("listening on http://%s, data in %s", *addr, *data)
	srv := &http.Server{Addr: *addr, Handler: handler(store), ReadHeaderTimeout: 5 * time.Second}
	log.Fatal(srv.ListenAndServe())
}

func defaultDataPath() string {
	dir, err := os.UserConfigDir() // ~/Library/Application Support on macOS
	if err != nil {
		dir = "."
	}
	return filepath.Join(dir, "strata-server", "state.json")
}

const maxRetry = 5 * time.Minute

func poll(ctx context.Context, store *Store, s Source) {
	for {
		wait := s.Every
		u, err := s.Fetch(ctx)
		if err != nil {
			log.Printf("%s: %v", s.Name, err)
			wait = min(wait, maxRetry)
		}
		if err := store.Apply(u); err != nil { // u may be partial; keep what we got
			log.Printf("%s: saving: %v", s.Name, err)
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(wait):
		}
	}
}

func handler(store *Store) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /v1/quotes", func(w http.ResponseWriter, _ *http.Request) {
		h := w.Header()
		h.Set("Content-Type", "application/json")
		h.Set("Cache-Control", "no-store")
		h.Set("Access-Control-Allow-Origin", "*") // the web build runs on another origin
		if err := json.NewEncoder(w).Encode(store.Snapshot()); err != nil {
			log.Printf("writing response: %v", err)
		}
	})
	return mux
}
