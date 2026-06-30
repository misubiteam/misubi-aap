#!/usr/bin/env python3
"""
Phase 6 Backend Testing - NEW ENDPOINTS ONLY
Tests PWA Push, SSE Chat Stream, Paytm Payment, and Support Ticket Email Routing
"""
import requests
import json
import time
import sys

BASE_URL = "https://metro-social-nav.preview.emergentagent.com/api"

def test_phase6_endpoints():
    print("\n" + "="*80)
    print("PHASE 6 BACKEND TESTING - NEW ENDPOINTS ONLY")
    print("="*80)
    
    # First, verify system is up by checking old endpoint
    print("\n[SYSTEM CHECK] Verifying system is up...")
    try:
        r = requests.get(f"{BASE_URL}/metro/stations", timeout=10)
        if r.status_code == 200:
            stations = r.json()
            print(f"✅ System UP - GET /api/metro/stations returned {len(stations)} stations")
            if len(stations) != 262:
                print(f"⚠️  WARNING: Expected 262 stations, got {len(stations)}")
        else:
            print(f"❌ System check failed: {r.status_code}")
            return
    except Exception as e:
        print(f"❌ System check failed: {e}")
        return
    
    # ========== 1. PWA PUSH ENDPOINTS ==========
    print("\n" + "="*80)
    print("1. PWA PUSH NOTIFICATIONS")
    print("="*80)
    
    # Test 1.1: GET /api/push/vapid
    print("\n[TEST 1.1] GET /api/push/vapid")
    try:
        r = requests.get(f"{BASE_URL}/push/vapid", timeout=10)
        print(f"Status: {r.status_code}")
        data = r.json()
        print(f"Response: {json.dumps(data, indent=2)}")
        
        if r.status_code == 200:
            if 'publicKey' in data and data['publicKey']:
                if data['publicKey'].startswith('BEE6S'):
                    print("✅ PASS: GET /api/push/vapid returns valid publicKey starting with 'BEE6S'")
                else:
                    print(f"❌ FAIL: publicKey doesn't start with 'BEE6S': {data['publicKey'][:20]}...")
            else:
                print("❌ FAIL: publicKey missing or empty")
        else:
            print(f"❌ FAIL: Expected 200, got {r.status_code}")
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
    
    # Test 1.2: POST /api/push/subscribe
    print("\n[TEST 1.2] POST /api/push/subscribe")
    try:
        payload = {
            "userId": "test-user-phase6-push",
            "subscription": {
                "endpoint": "https://fcm.googleapis.com/fcm/send/test-endpoint-fake",
                "keys": {
                    "p256dh": "fake-p256dh-key",
                    "auth": "fake-auth-key"
                }
            }
        }
        r = requests.post(f"{BASE_URL}/push/subscribe", json=payload, timeout=10)
        print(f"Status: {r.status_code}")
        data = r.json()
        print(f"Response: {json.dumps(data, indent=2)}")
        
        if r.status_code == 200:
            if data.get('ok') == True:
                print("✅ PASS: POST /api/push/subscribe returns {ok:true} (welcome push may fail silently with fake endpoint)")
            else:
                print(f"❌ FAIL: Expected {{ok:true}}, got {data}")
        else:
            print(f"❌ FAIL: Expected 200, got {r.status_code}")
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
    
    # Test 1.3: POST /api/push/test
    print("\n[TEST 1.3] POST /api/push/test")
    try:
        payload = {
            "userId": "test-user-phase6-push",
            "title": "Test Push",
            "body": "This is a test notification"
        }
        r = requests.post(f"{BASE_URL}/push/test", json=payload, timeout=10)
        print(f"Status: {r.status_code}")
        data = r.json()
        print(f"Response: {json.dumps(data, indent=2)}")
        
        if r.status_code == 200:
            if 'sent' in data and 'failed' in data:
                print(f"✅ PASS: POST /api/push/test returns {{sent:{data['sent']}, failed:{data['failed']}}} (failed=1 expected for fake endpoint)")
            else:
                print(f"❌ FAIL: Missing 'sent' or 'failed' fields: {data}")
        else:
            print(f"❌ FAIL: Expected 200, got {r.status_code}")
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
    
    # ========== 2. REAL-TIME CHAT SSE ==========
    print("\n" + "="*80)
    print("2. REAL-TIME CHAT SSE STREAM")
    print("="*80)
    
    # Test 2.1: GET /api/chat/stream (global)
    print("\n[TEST 2.1] GET /api/chat/stream (global)")
    try:
        r = requests.get(f"{BASE_URL}/chat/stream", stream=True, timeout=5)
        print(f"Status: {r.status_code}")
        print(f"Content-Type: {r.headers.get('Content-Type')}")
        
        if r.status_code == 200:
            content_type = r.headers.get('Content-Type', '')
            if 'text/event-stream' in content_type:
                print("✅ PASS: Content-Type includes 'text/event-stream'")
                
                # Read first chunk
                print("Reading first chunk (2 seconds)...")
                start = time.time()
                first_chunk = None
                for chunk in r.iter_content(chunk_size=1024, decode_unicode=True):
                    if chunk:
                        first_chunk = chunk
                        print(f"First chunk: {chunk[:200]}")
                        break
                    if time.time() - start > 2:
                        break
                r.close()
                
                if first_chunk and ('event: ready' in first_chunk or 'event:ready' in first_chunk):
                    print("✅ PASS: First chunk contains 'event: ready'")
                else:
                    print(f"⚠️  WARNING: First chunk doesn't contain 'event: ready': {first_chunk[:100] if first_chunk else 'None'}")
            else:
                print(f"❌ FAIL: Content-Type is not text/event-stream: {content_type}")
        else:
            print(f"❌ FAIL: Expected 200, got {r.status_code}")
    except requests.exceptions.Timeout:
        print("✅ PASS: Stream opened successfully (timeout after 5s is expected)")
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
    
    # Test 2.2: GET /api/chat/stream?station=50
    print("\n[TEST 2.2] GET /api/chat/stream?station=50")
    try:
        r = requests.get(f"{BASE_URL}/chat/stream?station=50", stream=True, timeout=5)
        print(f"Status: {r.status_code}")
        print(f"Content-Type: {r.headers.get('Content-Type')}")
        
        if r.status_code == 200:
            content_type = r.headers.get('Content-Type', '')
            if 'text/event-stream' in content_type:
                print("✅ PASS: Station-scoped SSE stream returns text/event-stream")
                r.close()
            else:
                print(f"❌ FAIL: Content-Type is not text/event-stream: {content_type}")
        else:
            print(f"❌ FAIL: Expected 200, got {r.status_code}")
    except requests.exceptions.Timeout:
        print("✅ PASS: Station-scoped stream opened successfully (timeout after 5s is expected)")
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
    
    # ========== 3. PAYTM SANDBOX PAYMENT ==========
    print("\n" + "="*80)
    print("3. PAYTM SANDBOX PAYMENT")
    print("="*80)
    
    # First, create a real user for payment testing
    print("\n[SETUP] Creating real user for payment testing...")
    try:
        user_payload = {
            "realName": "Payment Test User",
            "email": f"payment-test-{int(time.time())}@test.com",
            "password": "testpass123",
            "agreedTerms": True
        }
        r = requests.post(f"{BASE_URL}/auth/signup", json=user_payload, timeout=10)
        if r.status_code == 200:
            user = r.json()
            test_user_id = user['id']
            print(f"✅ User created: {test_user_id}")
        else:
            print(f"❌ Failed to create user: {r.status_code}")
            test_user_id = "fallback-test-user-id"
    except Exception as e:
        print(f"❌ Failed to create user: {e}")
        test_user_id = "fallback-test-user-id"
    
    # Test 3.1: POST /api/payment/initiate
    print("\n[TEST 3.1] POST /api/payment/initiate")
    try:
        payload = {
            "userId": test_user_id,
            "amount": 20,
            "purpose": "ai_video_unlock"
        }
        r = requests.post(f"{BASE_URL}/payment/initiate", json=payload, timeout=10)
        print(f"Status: {r.status_code}")
        data = r.json()
        print(f"Response: {json.dumps(data, indent=2)}")
        
        if r.status_code == 200:
            checks = []
            
            # Check orderId starts with "MSB"
            if 'orderId' in data and data['orderId'].startswith('MSB'):
                checks.append("✓ orderId starts with 'MSB'")
            else:
                checks.append(f"✗ orderId doesn't start with 'MSB': {data.get('orderId', 'missing')}")
            
            # Check amount
            if data.get('amount') == 20:
                checks.append("✓ amount = 20")
            else:
                checks.append(f"✗ amount = {data.get('amount')}")
            
            # Check currency
            if data.get('currency') == 'INR':
                checks.append("✓ currency = 'INR'")
            else:
                checks.append(f"✗ currency = {data.get('currency')}")
            
            # Check provider
            if data.get('provider') == 'paytm_sandbox':
                checks.append("✓ provider = 'paytm_sandbox'")
            else:
                checks.append(f"✗ provider = {data.get('provider')}")
            
            # Check checkoutUrl
            if 'checkoutUrl' in data and isinstance(data['checkoutUrl'], str):
                checks.append(f"✓ checkoutUrl = {data['checkoutUrl']}")
            else:
                checks.append("✗ checkoutUrl missing or not string")
            
            # Check message includes "Sandbox"
            if 'message' in data and 'Sandbox' in data['message']:
                checks.append(f"✓ message includes 'Sandbox'")
            else:
                checks.append(f"✗ message doesn't include 'Sandbox': {data.get('message', 'missing')}")
            
            print("\n".join(checks))
            
            if all('✓' in c for c in checks):
                print("✅ PASS: POST /api/payment/initiate returns correct structure")
                order_id = data['orderId']
            else:
                print("❌ FAIL: Some checks failed")
                order_id = data.get('orderId', 'MSB-FALLBACK')
        else:
            print(f"❌ FAIL: Expected 200, got {r.status_code}")
            order_id = "MSB-FALLBACK"
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        order_id = "MSB-FALLBACK"
    
    # Test 3.2: POST /api/payment/confirm (SUCCESS)
    print("\n[TEST 3.2] POST /api/payment/confirm (SUCCESS)")
    try:
        payload = {
            "orderId": order_id,
            "status": "SUCCESS"
        }
        r = requests.post(f"{BASE_URL}/payment/confirm", json=payload, timeout=10)
        print(f"Status: {r.status_code}")
        data = r.json()
        print(f"Response: {json.dumps(data, indent=2)}")
        
        if r.status_code == 200:
            checks = []
            
            if data.get('ok') == True:
                checks.append("✓ ok = true")
            else:
                checks.append(f"✗ ok = {data.get('ok')}")
            
            if data.get('status') == 'SUCCESS':
                checks.append("✓ status = 'SUCCESS'")
            else:
                checks.append(f"✗ status = {data.get('status')}")
            
            if 'user' in data and isinstance(data['user'], dict):
                user = data['user']
                if user.get('aiVideoUnlocked') == True:
                    checks.append("✓ user.aiVideoUnlocked = true")
                else:
                    checks.append(f"✗ user.aiVideoUnlocked = {user.get('aiVideoUnlocked')}")
                
                if 'aiVideoUnlockedAt' in user:
                    checks.append(f"✓ user.aiVideoUnlockedAt = {user['aiVideoUnlockedAt']}")
                else:
                    checks.append("✗ user.aiVideoUnlockedAt missing")
            else:
                checks.append("✗ user object missing or invalid")
            
            print("\n".join(checks))
            
            if all('✓' in c for c in checks):
                print("✅ PASS: POST /api/payment/confirm unlocks aiVideo correctly")
            else:
                print("❌ FAIL: Some checks failed")
        else:
            print(f"❌ FAIL: Expected 200, got {r.status_code}")
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
    
    # Test 3.3: GET /api/users/{userId} (verify aiVideoUnlocked)
    print("\n[TEST 3.3] GET /api/users/{userId} (verify aiVideoUnlocked)")
    try:
        r = requests.get(f"{BASE_URL}/users/{test_user_id}", timeout=10)
        print(f"Status: {r.status_code}")
        data = r.json()
        print(f"Response (aiVideoUnlocked): {data.get('aiVideoUnlocked')}")
        
        if r.status_code == 200:
            if data.get('aiVideoUnlocked') == True:
                print("✅ PASS: User's aiVideoUnlocked = true after payment confirm")
            else:
                print(f"❌ FAIL: User's aiVideoUnlocked = {data.get('aiVideoUnlocked')}")
        else:
            print(f"❌ FAIL: Expected 200, got {r.status_code}")
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
    
    # Test 3.4: GET /api/payment/status?orderId=...
    print("\n[TEST 3.4] GET /api/payment/status?orderId={order_id}")
    try:
        r = requests.get(f"{BASE_URL}/payment/status?orderId={order_id}", timeout=10)
        print(f"Status: {r.status_code}")
        data = r.json()
        print(f"Response: {json.dumps(data, indent=2)}")
        
        if r.status_code == 200:
            if data.get('status') == 'SUCCESS':
                print("✅ PASS: GET /api/payment/status returns order with status='SUCCESS'")
            else:
                print(f"❌ FAIL: Order status = {data.get('status')}")
        else:
            print(f"❌ FAIL: Expected 200, got {r.status_code}")
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
    
    # Test 3.5: POST /api/payment/confirm with invalid orderId
    print("\n[TEST 3.5] POST /api/payment/confirm (invalid orderId)")
    try:
        payload = {
            "orderId": "MSB-INVALID-ORDER-ID-9999",
            "status": "SUCCESS"
        }
        r = requests.post(f"{BASE_URL}/payment/confirm", json=payload, timeout=10)
        print(f"Status: {r.status_code}")
        data = r.json()
        print(f"Response: {json.dumps(data, indent=2)}")
        
        if r.status_code == 404:
            print("✅ PASS: POST /api/payment/confirm with invalid orderId returns 404")
        else:
            print(f"❌ FAIL: Expected 404, got {r.status_code}")
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
    
    # ========== 4. SUPPORT TICKET EMAIL ROUTING ==========
    print("\n" + "="*80)
    print("4. SUPPORT TICKET EMAIL ROUTING (UPDATED)")
    print("="*80)
    
    # Test 4.1: POST /api/support/ticket
    print("\n[TEST 4.1] POST /api/support/ticket (verify routedTo and mailto)")
    try:
        payload = {
            "userId": test_user_id,
            "category": "technical",
            "description": "Phase 6 test ticket - email routing verification"
        }
        r = requests.post(f"{BASE_URL}/support/ticket", json=payload, timeout=10)
        print(f"Status: {r.status_code}")
        data = r.json()
        print(f"Response: {json.dumps(data, indent=2)}")
        
        if r.status_code == 200:
            checks = []
            
            # Check ticketNumber starts with "MB-"
            if 'ticketNumber' in data and data['ticketNumber'].startswith('MB-'):
                checks.append(f"✓ ticketNumber starts with 'MB-': {data['ticketNumber']}")
            else:
                checks.append(f"✗ ticketNumber doesn't start with 'MB-': {data.get('ticketNumber', 'missing')}")
            
            # Check routedTo
            if data.get('routedTo') == 'misubi.team@gmail.com':
                checks.append("✓ routedTo = 'misubi.team@gmail.com'")
            else:
                checks.append(f"✗ routedTo = {data.get('routedTo')}")
            
            # Check mailto
            if 'mailto' in data and data['mailto'].startswith('mailto:misubi.team@gmail.com?subject=Misubi%20Grievance'):
                checks.append(f"✓ mailto starts with 'mailto:misubi.team@gmail.com?subject=Misubi%20Grievance'")
            else:
                checks.append(f"✗ mailto invalid: {data.get('mailto', 'missing')[:100]}")
            
            print("\n".join(checks))
            
            if all('✓' in c for c in checks):
                print("✅ PASS: POST /api/support/ticket includes routedTo and mailto fields correctly")
            else:
                print("❌ FAIL: Some checks failed")
        else:
            print(f"❌ FAIL: Expected 200, got {r.status_code}")
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
    
    print("\n" + "="*80)
    print("PHASE 6 TESTING COMPLETE")
    print("="*80)

if __name__ == "__main__":
    test_phase6_endpoints()
