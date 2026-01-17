// Real US cities with coordinates for realistic tracking
const ROUTE_CITIES = [
  { name: "Los Angeles, CA", lat: 34.0522, lng: -118.2437 },
  { name: "Barstow, CA", lat: 34.8958, lng: -117.0173 },
  { name: "Las Vegas, NV", lat: 36.1699, lng: -115.1398 },
  { name: "Flagstaff, AZ", lat: 35.1983, lng: -111.6513 },
  { name: "Albuquerque, NM", lat: 35.0844, lng: -106.6504 },
  { name: "Amarillo, TX", lat: 35.222, lng: -101.8313 },
  { name: "Oklahoma City, OK", lat: 35.4676, lng: -97.5164 },
  { name: "Little Rock, AR", lat: 34.7465, lng: -92.2896 },
  { name: "Memphis, TN", lat: 35.1495, lng: -90.049 },
  { name: "Nashville, TN", lat: 36.1627, lng: -86.7816 },
  { name: "Knoxville, TN", lat: 35.9606, lng: -83.9207 },
  { name: "Roanoke, VA", lat: 37.271, lng: -79.9414 },
  { name: "Richmond, VA", lat: 37.5407, lng: -77.436 },
  { name: "Washington, DC", lat: 38.9072, lng: -77.0369 },
  { name: "Philadelphia, PA", lat: 39.9526, lng: -75.1652 },
  { name: "New York, NY", lat: 40.7128, lng: -74.006 },
]

const STORAGE_KEY = "swifttrack_packages"
const AUTO_UPDATE_INTERVAL = 45 * 60 * 1000 // 45 minutes

// Default package data
const DEFAULT_PACKAGES = {
  "SWT-847291036": {
    trackingNumber: "SWT-847291036",
    status: "in_transit",
    origin: {
      city: "Los Angeles, CA",
      address: "1234 Shipping Way",
      name: "TechGadgets Inc.",
    },
    destination: {
      city: "New York, NY",
      address: "5678 Delivery Ave",
      name: "John Smith",
    },
    currentLocation: "Oklahoma City, OK",
    currentLocationIndex: 6,
    estimatedDelivery: getEstimatedDelivery(3),
    lastUpdated: new Date().toISOString(),
    events: generateEvents(6),
  },
}

function getEstimatedDelivery(daysFromNow) {
  const date = new Date()
  date.setDate(date.getDate() + daysFromNow)
  return date.toISOString()
}

function generateEvents(currentIndex) {
  const events = []
  const now = new Date()

  for (let i = 0; i <= currentIndex && i < ROUTE_CITIES.length; i++) {
    const eventDate = new Date(now)
    eventDate.setHours(eventDate.getHours() - (currentIndex - i) * 8)

    let status, description
    if (i === 0) {
      status = "Package picked up"
      description = "Package collected from sender"
    } else if (i === currentIndex) {
      status = "In transit"
      description = "Package arrived at facility"
    } else {
      status = "In transit"
      description = "Package departed facility"
    }

    events.push({
      status,
      location: ROUTE_CITIES[i].name,
      timestamp: eventDate.toISOString(),
      description,
    })
  }

  return events.reverse()
}

// Package Store Management
const PackageStore = {
  init() {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_PACKAGES))
    }
    this.checkAutoUpdate()
  },

  getPackages() {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? JSON.parse(stored) : DEFAULT_PACKAGES
  },

  getPackage(trackingNumber) {
    const packages = this.getPackages()
    return packages[trackingNumber] || null
  },

  savePackage(pkg) {
    const packages = this.getPackages()
    packages[pkg.trackingNumber] = pkg
    localStorage.setItem(STORAGE_KEY, JSON.stringify(packages))
  },

  deletePackage(trackingNumber) {
    const packages = this.getPackages()
    delete packages[trackingNumber]
    localStorage.setItem(STORAGE_KEY, JSON.stringify(packages))
  },

  updateLocation(trackingNumber, newLocation, newStatus) {
    const pkg = this.getPackage(trackingNumber)
    if (!pkg) return null

    const locationIndex = ROUTE_CITIES.findIndex((c) => c.name === newLocation)

    pkg.currentLocation = newLocation
    if (locationIndex !== -1) {
      pkg.currentLocationIndex = locationIndex
    }

    if (newStatus) {
      pkg.status = newStatus
    }

    pkg.lastUpdated = new Date().toISOString()

    // Add new event
    pkg.events.unshift({
      status: this.getStatusLabel(pkg.status),
      location: newLocation,
      timestamp: new Date().toISOString(),
      description: `Package ${this.getStatusLabel(pkg.status).toLowerCase()} at ${newLocation}`,
    })

    this.savePackage(pkg)
    return pkg
  },

  updateStatus(trackingNumber, newStatus) {
    const pkg = this.getPackage(trackingNumber)
    if (!pkg) return null

    pkg.status = newStatus
    pkg.lastUpdated = new Date().toISOString()

    // Add status change event
    pkg.events.unshift({
      status: this.getStatusLabel(newStatus),
      location: pkg.currentLocation,
      timestamp: new Date().toISOString(),
      description: `Package status updated to ${this.getStatusLabel(newStatus).toLowerCase()}`,
    })

    this.savePackage(pkg)
    return pkg
  },

  updatePackageDetails(trackingNumber, details) {
    const pkg = this.getPackage(trackingNumber)
    if (!pkg) return null

    if (details.origin) pkg.origin = { ...pkg.origin, ...details.origin }
    if (details.destination) pkg.destination = { ...pkg.destination, ...details.destination }
    pkg.lastUpdated = new Date().toISOString()

    this.savePackage(pkg)
    return pkg
  },

  createPackage(data) {
    const pkg = {
      trackingNumber: data.trackingNumber,
      status: "in_transit",
      origin: {
        city: data.originCity,
        address: data.originAddress,
        name: data.senderName,
      },
      destination: {
        city: data.destinationCity,
        address: data.destinationAddress,
        name: data.recipientName,
      },
      currentLocation: data.originCity,
      currentLocationIndex: 0,
      estimatedDelivery: getEstimatedDelivery(5),
      lastUpdated: new Date().toISOString(),
      events: [
        {
          status: "Package created",
          location: data.originCity,
          timestamp: new Date().toISOString(),
          description: "Shipment information received",
        },
      ],
    }

    this.savePackage(pkg)
    return pkg
  },

  getStatusLabel(status) {
    const labels = {
      in_transit: "In Transit",
      out_for_delivery: "Out for Delivery",
      delivered: "Delivered",
      picked_up: "Picked Up",
      exception: "Exception",
    }
    return labels[status] || status
  },

  checkAutoUpdate() {
    const packages = this.getPackages()
    const now = new Date().getTime()

    Object.values(packages).forEach((pkg) => {
      if (pkg.status === "delivered" || pkg.status === "picked_up") return

      const lastUpdate = new Date(pkg.lastUpdated).getTime()
      const timeSinceUpdate = now - lastUpdate

      if (timeSinceUpdate >= AUTO_UPDATE_INTERVAL) {
        const currentIndex = pkg.currentLocationIndex || 0
        if (currentIndex < ROUTE_CITIES.length - 1) {
          const nextIndex = currentIndex + 1
          const nextCity = ROUTE_CITIES[nextIndex].name

          pkg.currentLocation = nextCity
          pkg.currentLocationIndex = nextIndex
          pkg.lastUpdated = new Date().toISOString()

          pkg.events.unshift({
            status: "In Transit",
            location: nextCity,
            timestamp: new Date().toISOString(),
            description: `Package arrived at ${nextCity}`,
          })

          this.savePackage(pkg)
        }
      }
    })
  },

  getRouteCities() {
    return ROUTE_CITIES
  },
}

// Initialize on load
PackageStore.init()
