package main

import (
	"context"
	"encoding/json"
	"io"
	"math"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// stub serves body (or calls check) for every request.
func stub(t *testing.T, body func(*http.Request) string) string {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b := body(r)
		if b == "" {
			w.WriteHeader(http.StatusTooManyRequests)
			return
		}
		io.WriteString(w, b)
	}))
	t.Cleanup(srv.Close)
	return srv.URL
}

func near(a, b float64) bool { return math.Abs(a-b) < 1e-6 }

func TestTWSE(t *testing.T) {
	base := stub(t, func(*http.Request) string {
		return `[
		{"Date":"1151231","Code":"2330","TradeVolume":"18205173","TradeValue":"39154626065","ClosingPrice":"2150.00","Change":"-25.0000"},
		{"Date":"1151231","Code":"2454","TradeVolume":"0","TradeValue":"0","ClosingPrice":"","Change":"0"},
		{"Date":"1151231","Code":"9999","TradeVolume":"1","TradeValue":"1","ClosingPrice":"1","Change":"0"}]`
	})
	got, err := twse(base).Fetch(context.Background())
	if err == nil || !strings.Contains(err.Error(), "2454") || !strings.Contains(err.Error(), "0050") {
		t.Errorf("want errors naming the untraded and missing symbols, got %v", err)
	}
	if len(got.Quotes) != 1 {
		t.Fatalf("quotes = %v", got.Quotes)
	}
	q := got.Quotes["2330"]
	asOf := time.Date(2026, 12, 31, 5, 30, 0, 0, time.UTC).UnixMilli()
	if q.Price != 2150 || q.Change != -25 || !near(q.Pct, -25.0/2175*100) ||
		q.Day != "2026-12-31" || q.AsOf != asOf || !near(*q.Volume, 18205.173) || !near(*q.Amount, 391.54626065) {
		t.Errorf("quote = %+v", q)
	}
}

func TestFinnhub(t *testing.T) {
	base := stub(t, func(r *http.Request) string {
		if r.Header.Get("X-Finnhub-Token") != "k" || strings.Contains(r.URL.String(), "token") {
			t.Error("the key must be sent as a header only")
		}
		switch r.URL.Query().Get("symbol") {
		case "AAPL": // 2026-12-31 16:00 in New York, already Jan 1 in Taipei
			return `{"c":200,"d":-2,"dp":-0.99,"t":1798750800}`
		case "NVDA":
			return `{"c":0,"d":null,"dp":null,"t":0}`
		}
		return ""
	})
	got, err := finnhub(base, "k").Fetch(context.Background())
	if err == nil || !strings.Contains(err.Error(), "NVDA: no data") || !strings.Contains(err.Error(), "429") {
		t.Errorf("err = %v", err)
	}
	if q := got.Quotes["AAPL"]; len(got.Quotes) != 1 || q.Price != 200 || q.Day != "2026-12-31" {
		t.Errorf("quotes = %+v", got.Quotes)
	}
}

func TestCoinGecko(t *testing.T) {
	base := stub(t, func(r *http.Request) string {
		if r.Header.Get("x-cg-demo-api-key") != "k" {
			t.Error("missing key")
		}
		return `{"bitcoin":{"twd":1100000,"twd_24h_change":10,"twd_24h_vol":5e10,"last_updated_at":1798795640}}`
	})
	got, err := coingecko(base, "k").Fetch(context.Background())
	if err == nil {
		t.Error("want an error for missing ETH")
	}
	q := got.Quotes["BTC"]
	if q.Price != 1100000 || !near(q.Change, 100000) || *q.Amount != 500 || q.Day != "2027-01-01" {
		t.Errorf("quote = %+v", q)
	}
}

func TestExchangeRate(t *testing.T) {
	base := stub(t, func(*http.Request) string {
		return `{"time_last_update_unix":1798761751,"rates":{"TWD":33.169023}}`
	})
	got, err := exchangeRate(base).Fetch(context.Background())
	if err != nil || got.USDTWD != 33.169023 || got.FXDay != "2027-01-01" {
		t.Errorf("got %+v, %v", got, err)
	}
}

func TestStoreKeepsLastGoodPriceAndHistory(t *testing.T) {
	path := filepath.Join(t.TempDir(), "sub", "state.json")
	s, err := OpenStore(path)
	if err != nil {
		t.Fatal(err)
	}
	apply := func(price float64, asOf int64, day string) {
		t.Helper()
		if err := s.Apply(Snapshot{Quotes: map[string]Quote{"X": {Price: price, AsOf: asOf, Day: day}}}); err != nil {
			t.Fatal(err)
		}
	}
	apply(10, 1, "d1")
	apply(11, 2, "d1") // later the same day: replaces the day's price
	apply(12, 3, "d2")
	apply(99, 1, "d1") // late arrival: ignored
	apply(0, 9, "d3")  // not a price: ignored
	if err := s.Apply(Snapshot{USDTWD: 33, FXAsOf: 1, FXDay: "d2"}); err != nil {
		t.Fatal(err)
	}

	s, err = OpenStore(path) // restart
	if err != nil {
		t.Fatal(err)
	}
	if snap := s.Snapshot(); snap.Quotes["X"].Price != 12 || snap.USDTWD != 33 {
		t.Errorf("snapshot = %+v", snap)
	}
	got, _ := json.Marshal(s.st.History)
	if want := `{"d1":{"X":11},"d2":{"USDTWD":33,"X":12}}`; string(got) != want {
		t.Errorf("history = %s, want %s", got, want)
	}
}

func TestOpenStoreRefusesCorruptFile(t *testing.T) {
	path := filepath.Join(t.TempDir(), "state.json")
	if err := os.WriteFile(path, []byte("{oops"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := OpenStore(path); err == nil {
		t.Error("want an error, not silently lost history")
	}
}

func TestHandler(t *testing.T) {
	s, err := OpenStore(filepath.Join(t.TempDir(), "state.json"))
	if err != nil {
		t.Fatal(err)
	}
	rec := httptest.NewRecorder()
	handler(s).ServeHTTP(rec, httptest.NewRequest("GET", "/v1/quotes", nil))
	if rec.Code != 200 || rec.Header().Get("Access-Control-Allow-Origin") != "*" ||
		strings.TrimSpace(rec.Body.String()) != `{"usdTwd":0,"fxAsOf":0,"fxDay":"","quotes":{}}` {
		t.Errorf("%d %s", rec.Code, rec.Body)
	}
}
