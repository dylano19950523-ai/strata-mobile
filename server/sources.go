package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
	_ "time/tzdata" // zones below must load even without a system database
)

var (
	taipei  = mustZone("Asia/Taipei")
	newYork = mustZone("America/New_York")
)

func mustZone(name string) *time.Location {
	loc, err := time.LoadLocation(name)
	if err != nil {
		panic(err)
	}
	return loc
}

// The symbols mirror ASSETS in app/src/data.ts.
var (
	twSymbols   = []string{"2330", "2454", "0050", "2317"}
	usSymbols   = []string{"AAPL", "NVDA", "TSLA"}
	cryptoCoins = map[string]string{"bitcoin": "BTC", "ethereum": "ETH"}
)

// Source fetches part of a Snapshot. Fetch may return partial data together
// with an error.
type Source struct {
	Name  string
	Every time.Duration
	Fetch func(context.Context) (Snapshot, error)
}

var client = &http.Client{Timeout: 30 * time.Second}

func getJSON(ctx context.Context, url string, header map[string]string, out any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return err
	}
	for k, v := range header {
		req.Header.Set(k, v)
	}
	res, err := client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("%s: %s", req.URL.Host, res.Status)
	}
	return json.NewDecoder(res.Body).Decode(out)
}

// TWSE: official open data, daily closes only.
func twse(base string) Source {
	return Source{"twse", 30 * time.Minute, func(ctx context.Context) (Snapshot, error) {
		var rows []struct{ Date, Code, TradeVolume, TradeValue, ClosingPrice, Change string }
		if err := getJSON(ctx, base+"/v1/exchangeReport/STOCK_DAY_ALL", nil, &rows); err != nil {
			return Snapshot{}, err
		}
		want := map[string]bool{}
		for _, s := range twSymbols {
			want[s] = true
		}
		out := map[string]Quote{}
		var errs []error
		for _, r := range rows {
			if !want[r.Code] {
				continue
			}
			delete(want, r.Code)
			q, err := twseQuote(r.Date, r.ClosingPrice, r.Change, r.TradeVolume, r.TradeValue)
			if err != nil {
				errs = append(errs, fmt.Errorf("%s: %w", r.Code, err))
				continue
			}
			out[r.Code] = q
		}
		for s := range want {
			errs = append(errs, fmt.Errorf("%s: not in response", s))
		}
		return Snapshot{Quotes: out}, errors.Join(errs...)
	}}
}

func twseQuote(date, closing, change, volume, value string) (Quote, error) {
	day, err := rocDate(date)
	if err != nil {
		return Quote{}, err
	}
	var n [4]float64
	for i, s := range []string{closing, change, volume, value} {
		// a day without trades has an empty or dashed close
		if n[i], err = strconv.ParseFloat(strings.ReplaceAll(s, ",", ""), 64); err != nil {
			return Quote{}, err
		}
	}
	lots, amount := n[2]/1000, n[3]/1e8
	q := Quote{
		Price: n[0], Change: n[1], Volume: &lots, Amount: &amount,
		AsOf: day.Add(13*time.Hour + 30*time.Minute).UnixMilli(), // market close
		Day:  day.Format(time.DateOnly),
	}
	if prev := q.Price - q.Change; prev > 0 {
		q.Pct = q.Change / prev * 100
	}
	return q, nil
}

// rocDate parses a Minguo date such as 1151231 (2026-12-31).
func rocDate(s string) (time.Time, error) {
	if len(s) != 7 {
		return time.Time{}, fmt.Errorf("bad ROC date %q", s)
	}
	y, err := strconv.Atoi(s[:3])
	if err != nil {
		return time.Time{}, fmt.Errorf("bad ROC date %q", s)
	}
	return time.ParseInLocation("20060102", strconv.Itoa(y+1911)+s[3:], taipei)
}

func finnhub(base, key string) Source {
	return Source{"finnhub", time.Minute, func(ctx context.Context) (Snapshot, error) {
		out := map[string]Quote{}
		var errs []error
		for _, sym := range usSymbols {
			var r struct {
				C  float64 // current
				D  float64 // change
				DP float64 // change %
				T  int64   // epoch s
			}
			u := base + "/api/v1/quote?symbol=" + url.QueryEscape(sym)
			// header rather than query string: request errors print the URL
			err := getJSON(ctx, u, map[string]string{"X-Finnhub-Token": key}, &r)
			if err == nil && (r.C <= 0 || r.T <= 0) { // how it reports unknown symbols
				err = errors.New("no data")
			}
			if err != nil {
				errs = append(errs, fmt.Errorf("%s: %w", sym, err))
				continue
			}
			t := time.Unix(r.T, 0)
			out[sym] = Quote{
				Price: r.C, Change: r.D, Pct: r.DP,
				AsOf: t.UnixMilli(), Day: t.In(newYork).Format(time.DateOnly),
			}
		}
		return Snapshot{Quotes: out}, errors.Join(errs...)
	}}
}

// Every 5 minutes stays under the demo plan's 10,000 calls a month.
func coingecko(base, key string) Source {
	return Source{"coingecko", 5 * time.Minute, func(ctx context.Context) (Snapshot, error) {
		var r map[string]struct {
			TWD       float64 `json:"twd"`
			Pct       float64 `json:"twd_24h_change"`
			Vol       float64 `json:"twd_24h_vol"`
			UpdatedAt int64   `json:"last_updated_at"`
		}
		header := map[string]string{}
		if key != "" {
			header["x-cg-demo-api-key"] = key
		}
		u := base + "/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=twd" +
			"&include_24hr_change=true&include_24hr_vol=true&include_last_updated_at=true"
		if err := getJSON(ctx, u, header, &r); err != nil {
			return Snapshot{}, err
		}
		out := map[string]Quote{}
		var errs []error
		for id, sym := range cryptoCoins {
			c := r[id]
			if c.TWD <= 0 || c.UpdatedAt <= 0 {
				errs = append(errs, fmt.Errorf("%s: no data", sym))
				continue
			}
			t, amount := time.Unix(c.UpdatedAt, 0), c.Vol/1e8
			q := Quote{
				Price: c.TWD, Pct: c.Pct, Amount: &amount,
				AsOf: t.UnixMilli(), Day: t.In(taipei).Format(time.DateOnly),
			}
			if c.Pct > -100 {
				q.Change = c.TWD - c.TWD/(1+c.Pct/100)
			}
			out[sym] = q
		}
		return Snapshot{Quotes: out}, errors.Join(errs...)
	}}
}

// The provider publishes once a day; hourly checks pick that up promptly.
func exchangeRate(base string) Source {
	return Source{"exchangerate-api", time.Hour, func(ctx context.Context) (Snapshot, error) {
		var r struct {
			Updated int64              `json:"time_last_update_unix"`
			Rates   map[string]float64 `json:"rates"`
		}
		if err := getJSON(ctx, base+"/v6/latest/USD", nil, &r); err != nil {
			return Snapshot{}, err
		}
		if r.Rates["TWD"] <= 0 || r.Updated <= 0 {
			return Snapshot{}, errors.New("no TWD rate")
		}
		t := time.Unix(r.Updated, 0)
		return Snapshot{
			USDTWD: r.Rates["TWD"], FXAsOf: t.UnixMilli(), FXDay: t.UTC().Format(time.DateOnly),
		}, nil
	}}
}
