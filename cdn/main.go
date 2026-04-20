package main

import (
	"crypto/sha256"
	"fmt"
	"io"
	"io/ioutil"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

var port = 8080
var cacheDir = "./cache"
var originServer = "https://uol.com.br"

func handleCache(w http.ResponseWriter, r *http.Request) {
	var body []byte
	start := time.Now()

	if err := os.MkdirAll(cacheDir, 0755); err != nil {
		http.Error(w, "Failed to create cache directory", http.StatusInternalServerError)
		return
	}
	hash := generateHash(r.Method + r.URL.String() + r.URL.RawQuery)
	fmt.Printf("Cache key for request: %s\n", hash)

	cachePath := filepath.Join(cacheDir, hash)

	_, err := os.Stat(cachePath)

	if os.IsNotExist(err) {
		fmt.Printf("Cache miss \n")

		url := fmt.Sprintf("%s%s", originServer, r.URL.Path)

		resp, err := http.Get(url)
		if err != nil {
			http.Error(w, "Failed to fetch from origin server", http.StatusBadGateway)
			return
		}

		defer resp.Body.Close()

		body, err = io.ReadAll(resp.Body)
		if err != nil {
			http.Error(w, "Failed to read response from origin server", http.StatusInternalServerError)
			return
		}

		ioutil.WriteFile(cachePath, body, 0644)

	} else {
		fmt.Printf("Cache hit \n")
		body, err = ioutil.ReadFile(cachePath)
		if err != nil {
			http.Error(w, "Failed to read from cache", http.StatusInternalServerError)
			return
		}
	}

	fmt.Printf("Request %v processed in:  %v\n", r.URL.Path, time.Since(start))
	w.Write(body)
}

func generateHash(url string) string {	
	hash := fmt.Sprintf("%x", sha256.Sum256([]byte(url)))
	return hash
}

func main() {
	mux := http.NewServeMux()

	mux.HandleFunc("/", handleCache)

	fmt.Printf("Starting CDN server on port %d...\n", port)
	if err := http.ListenAndServe(fmt.Sprintf(":%d", port), mux); err != nil {
		fmt.Printf("Failed to start server: %v\n", err)
	}
}