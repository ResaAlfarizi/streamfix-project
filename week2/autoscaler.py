#!/usr/bin/env python3
"""
StreamFix Auto-Scaler for Docker Swarm
Week 2: Dynamic scaling based on CPU usage

Monitors Frontend service CPU and scales up/down automatically.
"""

import subprocess
import time
import re
from datetime import datetime
import json

# Configuration
SERVICE_NAME = "streamfix_frontend"
CPU_THRESHOLD_HIGH = 70  # Scale UP if CPU > 70%
CPU_THRESHOLD_LOW = 30   # Scale DOWN if CPU < 30%
CHECK_INTERVAL = 10      # Check every 10 seconds
SCALE_UP_THRESHOLD = 2   # 2 consecutive high readings before scale up
SCALE_DOWN_THRESHOLD = 5 # 5 consecutive low readings before scale down
COOLDOWN = 60            # 60 seconds cooldown between scaling actions
MIN_REPLICAS = 1
MAX_REPLICAS = 10

# State
high_cpu_count = 0
low_cpu_count = 0
last_scale_time = 0

def log(message):
    """Log with timestamp"""
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    print(f"[{timestamp}] {message}")

def get_service_replicas():
    """Get current number of replicas for the service"""
    try:
        cmd = f"docker service inspect {SERVICE_NAME} --format '{{{{.Spec.Mode.Replicated.Replicas}}}}'"
        result = subprocess.check_output(cmd, shell=True, text=True).strip()
        return int(result)
    except Exception as e:
        log(f"Error getting replicas: {e}")
        return None

def get_service_cpu():
    """Get average CPU usage of all service containers"""
    try:
        # Get container IDs for the service
        cmd = f"docker service ps {SERVICE_NAME} --filter desired-state=running --format '{{{{.Name}}}}.{{{{.ID}}}}'"
        containers = subprocess.check_output(cmd, shell=True, text=True).strip().split('\n')
        
        if not containers or containers == ['']:
            log("No running containers found")
            return None
        
        # Get CPU stats for each container
        cpu_values = []
        for container in containers:
            try:
                stats_cmd = f"docker stats {container} --no-stream --format '{{{{.CPUPerc}}}}'"
                cpu_str = subprocess.check_output(stats_cmd, shell=True, text=True).strip()
                # Remove % sign and convert to float
                cpu = float(cpu_str.replace('%', ''))
                cpu_values.append(cpu)
            except:
                continue
        
        if not cpu_values:
            return None
        
        # Return average CPU
        avg_cpu = sum(cpu_values) / len(cpu_values)
        return avg_cpu
    except Exception as e:
        log(f"Error getting CPU: {e}")
        return None

def scale_service(replicas):
    """Scale service to target number of replicas"""
    try:
        cmd = f"docker service scale {SERVICE_NAME}={replicas}"
        result = subprocess.check_output(cmd, shell=True, text=True)
        log(f"✅ Scaled {SERVICE_NAME} to {replicas} replicas")
        log(result.strip())
        return True
    except Exception as e:
        log(f"❌ Error scaling service: {e}")
        return False

def should_cooldown():
    """Check if still in cooldown period.
    Returns (bool, int): (in_cooldown, seconds_remaining)
    """
    global last_scale_time
    if last_scale_time == 0:
        return False, 0

    time_since_last_scale = time.time() - last_scale_time
    if time_since_last_scale < COOLDOWN:
        remaining = int(COOLDOWN - time_since_last_scale)
        return True, remaining
    return False, 0

def main():
    global high_cpu_count, low_cpu_count, last_scale_time
    
    log("🚀 StreamFix Auto-Scaler Started")
    log(f"Configuration:")
    log(f"  Service: {SERVICE_NAME}")
    log(f"  CPU High Threshold: {CPU_THRESHOLD_HIGH}%")
    log(f"  CPU Low Threshold: {CPU_THRESHOLD_LOW}%")
    log(f"  Scale Up After: {SCALE_UP_THRESHOLD} checks")
    log(f"  Scale Down After: {SCALE_DOWN_THRESHOLD} checks")
    log(f"  Cooldown: {COOLDOWN}s")
    log(f"  Min/Max Replicas: {MIN_REPLICAS}/{MAX_REPLICAS}")
    log("=" * 60)
    
    while True:
        try:
            # Get current state
            current_replicas = get_service_replicas()
            avg_cpu = get_service_cpu()
            
            if current_replicas is None or avg_cpu is None:
                log("⚠️  Unable to get service metrics, retrying...")
                time.sleep(CHECK_INTERVAL)
                continue
            
            log(f"📊 Current: {current_replicas} replicas, Avg CPU: {avg_cpu:.1f}%")
            
            # Check if in cooldown
            in_cooldown, remaining = should_cooldown()
            if in_cooldown:
                log(f"⏳ Cooldown: {remaining}s remaining")
                high_cpu_count = 0
                low_cpu_count = 0
                time.sleep(CHECK_INTERVAL)
                continue
            
            # Check for scale UP condition
            if avg_cpu > CPU_THRESHOLD_HIGH:
                high_cpu_count += 1
                low_cpu_count = 0
                log(f"🔥 High CPU detected ({high_cpu_count}/{SCALE_UP_THRESHOLD})")
                
                if high_cpu_count >= SCALE_UP_THRESHOLD:
                    if current_replicas < MAX_REPLICAS:
                        # Scale up strategy: add 1-3 replicas based on CPU severity
                        if avg_cpu > 90:
                            new_replicas = min(current_replicas + 3, MAX_REPLICAS)
                        elif avg_cpu > 80:
                            new_replicas = min(current_replicas + 2, MAX_REPLICAS)
                        else:
                            new_replicas = min(current_replicas + 1, MAX_REPLICAS)
                        
                        log(f"⬆️  SCALING UP: {current_replicas} → {new_replicas}")
                        if scale_service(new_replicas):
                            last_scale_time = time.time()
                            high_cpu_count = 0
                    else:
                        log(f"⚠️  Already at MAX replicas ({MAX_REPLICAS})")
                        high_cpu_count = 0
            
            # Check for scale DOWN condition
            elif avg_cpu < CPU_THRESHOLD_LOW:
                low_cpu_count += 1
                high_cpu_count = 0
                log(f"❄️  Low CPU detected ({low_cpu_count}/{SCALE_DOWN_THRESHOLD})")
                
                if low_cpu_count >= SCALE_DOWN_THRESHOLD:
                    if current_replicas > MIN_REPLICAS:
                        # Scale down: remove 1 replica at a time (conservative)
                        new_replicas = max(current_replicas - 1, MIN_REPLICAS)
                        
                        log(f"⬇️  SCALING DOWN: {current_replicas} → {new_replicas}")
                        if scale_service(new_replicas):
                            last_scale_time = time.time()
                            low_cpu_count = 0
                    else:
                        log(f"⚠️  Already at MIN replicas ({MIN_REPLICAS})")
                        low_cpu_count = 0
            
            # CPU in normal range
            else:
                if high_cpu_count > 0 or low_cpu_count > 0:
                    log(f"✅ CPU normalized, resetting counters")
                high_cpu_count = 0
                low_cpu_count = 0
            
            time.sleep(CHECK_INTERVAL)
        
        except KeyboardInterrupt:
            log("\n🛑 Auto-Scaler stopped by user")
            break
        except Exception as e:
            log(f"❌ Unexpected error: {e}")
            time.sleep(CHECK_INTERVAL)

if __name__ == "__main__":
    main()
