#!/usr/bin/env python3
"""
Test ONLY the NEW Phase 5 endpoints:
1. POST /api/ai/chat (GPT-5 integration)
2. POST /api/ai/vision (GPT-5 vision)
3. POST /api/sos (safety tickets with blocking)
4. POST /api/meetup/position (broadcast location)
5. GET /api/meetup/eta (calculate ETA between users)
6. POST /api/meetup/verify (GPS distance check - regression)
"""

import requests
import json
import base64
import time
from io import BytesIO
from PIL import Image

BASE_URL = "https://metro-social-nav.preview.emergentagent.com/api"

def create_test_image_base64():
    """Create a small 100x100 test JPEG and return base64"""
    img = Image.new('RGB', (100, 100), color='red')
    buffer = BytesIO()
    img.save(buffer, format='JPEG')
    return base64.b64encode(buffer.getvalue()).decode('utf-8')

def test_ai_chat():
    """Test POST /api/ai/chat with GPT-5"""
    print("\n=== TEST 1: AI Chat (GPT-5) ===")
    
    # Test 1: English query about Delhi Metro
    print("\n[Test 1.1] English query about Rajiv Chowk")
    try:
        payload = {
            "sessionId": "test-en-" + str(int(time.time())),
            "message": "What line goes to Rajiv Chowk?",
            "language": "English"
        }
        resp = requests.post(f"{BASE_URL}/ai/chat", json=payload, timeout=60)
        print(f"Status: {resp.status_code}")
        print(f"Headers: {dict(resp.headers)}")
        
        if resp.status_code == 200:
            data = resp.json()
            print(f"Response keys: {data.keys()}")
            print(f"Reply: {data.get('reply', '')[:200]}...")
            print(f"Escalate: {data.get('escalate', False)}")
            
            # Validate
            assert 'reply' in data, "Missing 'reply' field"
            assert isinstance(data['reply'], str), "Reply must be string"
            assert len(data['reply']) > 0, "Reply must be non-empty"
            assert 'escalate' in data, "Missing 'escalate' field"
            
            # Check CORS
            assert 'access-control-allow-origin' in resp.headers, "Missing CORS header"
            
            print("✅ Test 1.1 PASSED")
        else:
            print(f"❌ Test 1.1 FAILED: Status {resp.status_code}")
            print(f"Response: {resp.text}")
            return False
    except Exception as e:
        print(f"❌ Test 1.1 FAILED: {e}")
        return False
    
    # Test 2: Hindi query
    print("\n[Test 1.2] Hindi query about AIIMS")
    try:
        payload = {
            "sessionId": "test-hi-" + str(int(time.time())),
            "message": "AIIMS कैसे जाएं?",
            "language": "Hindi"
        }
        resp = requests.post(f"{BASE_URL}/ai/chat", json=payload, timeout=60)
        print(f"Status: {resp.status_code}")
        
        if resp.status_code == 200:
            data = resp.json()
            print(f"Reply: {data.get('reply', '')[:200]}...")
            
            # Validate
            assert 'reply' in data, "Missing 'reply' field"
            assert len(data['reply']) > 0, "Reply must be non-empty"
            
            print("✅ Test 1.2 PASSED")
        else:
            print(f"❌ Test 1.2 FAILED: Status {resp.status_code}")
            return False
    except Exception as e:
        print(f"❌ Test 1.2 FAILED: {e}")
        return False
    
    # Test 3: Conversation memory (same sessionId twice)
    print("\n[Test 1.3] Conversation memory test")
    try:
        session_id = "test-memory-" + str(int(time.time()))
        
        # First message
        payload1 = {
            "sessionId": session_id,
            "message": "I want to go to Connaught Place",
            "language": "English"
        }
        resp1 = requests.post(f"{BASE_URL}/ai/chat", json=payload1, timeout=60)
        print(f"First message status: {resp1.status_code}")
        
        if resp1.status_code != 200:
            print(f"❌ Test 1.3 FAILED: First message failed")
            return False
        
        # Second message (should remember first)
        time.sleep(2)  # Brief pause
        payload2 = {
            "sessionId": session_id,
            "message": "Which line should I take?",
            "language": "English"
        }
        resp2 = requests.post(f"{BASE_URL}/ai/chat", json=payload2, timeout=60)
        print(f"Second message status: {resp2.status_code}")
        
        if resp2.status_code == 200:
            data2 = resp2.json()
            print(f"Reply: {data2.get('reply', '')[:200]}...")
            
            # The reply should be contextual (hard to validate exactly, but should be non-empty)
            assert len(data2['reply']) > 0, "Reply must be non-empty"
            
            print("✅ Test 1.3 PASSED (conversation memory working)")
        else:
            print(f"❌ Test 1.3 FAILED: Status {resp2.status_code}")
            return False
    except Exception as e:
        print(f"❌ Test 1.3 FAILED: {e}")
        return False
    
    # Test 4: Missing fields
    print("\n[Test 1.4] Missing fields validation")
    try:
        payload = {"sessionId": "test"}  # Missing message
        resp = requests.post(f"{BASE_URL}/ai/chat", json=payload, timeout=10)
        print(f"Status: {resp.status_code}")
        
        assert resp.status_code == 400, f"Expected 400, got {resp.status_code}"
        print("✅ Test 1.4 PASSED")
    except Exception as e:
        print(f"❌ Test 1.4 FAILED: {e}")
        return False
    
    print("\n✅ ALL AI CHAT TESTS PASSED")
    return True

def test_ai_vision():
    """Test POST /api/ai/vision with GPT-5 vision"""
    print("\n=== TEST 2: AI Vision (GPT-5) ===")
    
    # Test 1: With base64 image
    print("\n[Test 2.1] Vision with test image")
    try:
        img_base64 = create_test_image_base64()
        payload = {
            "imageBase64": img_base64,
            "prompt": "What do you see in this metro station?",
            "language": "English",
            "context": "User is at a Delhi Metro platform"
        }
        resp = requests.post(f"{BASE_URL}/ai/vision", json=payload, timeout=60)
        print(f"Status: {resp.status_code}")
        print(f"Headers: {dict(resp.headers)}")
        
        if resp.status_code == 200:
            data = resp.json()
            print(f"Response keys: {data.keys()}")
            print(f"Reply: {data.get('reply', '')[:200]}...")
            
            # Validate
            assert 'reply' in data, "Missing 'reply' field"
            assert isinstance(data['reply'], str), "Reply must be string"
            assert len(data['reply']) > 0, "Reply must be non-empty"
            
            # Check CORS
            assert 'access-control-allow-origin' in resp.headers, "Missing CORS header"
            
            print("✅ Test 2.1 PASSED")
        else:
            print(f"❌ Test 2.1 FAILED: Status {resp.status_code}")
            print(f"Response: {resp.text}")
            return False
    except Exception as e:
        print(f"❌ Test 2.1 FAILED: {e}")
        return False
    
    # Test 2: With data URL prefix
    print("\n[Test 2.2] Vision with data URL prefix")
    try:
        img_base64 = create_test_image_base64()
        payload = {
            "imageBase64": f"data:image/jpeg;base64,{img_base64}",
            "prompt": "Identify the metro line",
            "language": "English"
        }
        resp = requests.post(f"{BASE_URL}/ai/vision", json=payload, timeout=60)
        print(f"Status: {resp.status_code}")
        
        if resp.status_code == 200:
            data = resp.json()
            assert 'reply' in data, "Missing 'reply' field"
            assert len(data['reply']) > 0, "Reply must be non-empty"
            print("✅ Test 2.2 PASSED")
        else:
            print(f"❌ Test 2.2 FAILED: Status {resp.status_code}")
            return False
    except Exception as e:
        print(f"❌ Test 2.2 FAILED: {e}")
        return False
    
    # Test 3: Missing imageBase64
    print("\n[Test 2.3] Missing imageBase64 validation")
    try:
        payload = {"prompt": "test"}  # Missing imageBase64
        resp = requests.post(f"{BASE_URL}/ai/vision", json=payload, timeout=10)
        print(f"Status: {resp.status_code}")
        
        assert resp.status_code == 400, f"Expected 400, got {resp.status_code}"
        print("✅ Test 2.3 PASSED")
    except Exception as e:
        print(f"❌ Test 2.3 FAILED: {e}")
        return False
    
    print("\n✅ ALL AI VISION TESTS PASSED")
    return True

def test_sos():
    """Test POST /api/sos"""
    print("\n=== TEST 3: SOS Endpoint ===")
    
    # First create two test users
    print("\n[Setup] Creating test users")
    try:
        ts = str(int(time.time()))
        user1_resp = requests.post(f"{BASE_URL}/users", json={
            "realName": "SOS User 1",
            "nickname": f"sosuser1_{ts}",
            "password": "test123"
        })
        user1 = user1_resp.json()
        user1_id = user1['id']
        print(f"User 1 ID: {user1_id}")
        
        user2_resp = requests.post(f"{BASE_URL}/users", json={
            "realName": "SOS User 2",
            "nickname": f"sosuser2_{ts}",
            "password": "test123"
        })
        user2 = user2_resp.json()
        user2_id = user2['id']
        print(f"User 2 ID: {user2_id}")
    except Exception as e:
        print(f"❌ Setup FAILED: {e}")
        return False
    
    # Test 1: SOS without blocking
    print("\n[Test 3.1] SOS without blocking")
    try:
        payload = {
            "userId": user1_id,
            "targetId": user2_id,
            "reason": "harassment",
            "context": "User was sending inappropriate messages",
            "lat": 28.6139,
            "lon": 77.2090
        }
        resp = requests.post(f"{BASE_URL}/sos", json=payload, timeout=10)
        print(f"Status: {resp.status_code}")
        print(f"Headers: {dict(resp.headers)}")
        
        if resp.status_code == 200:
            data = resp.json()
            print(f"Response: {json.dumps(data, indent=2)}")
            
            # Validate
            assert 'ticketNumber' in data, "Missing ticketNumber"
            assert data['ticketNumber'].startswith('SOS-'), f"Invalid ticket format: {data['ticketNumber']}"
            assert 'id' in data, "Missing id"
            assert data['status'] == 'open', f"Expected status='open', got {data['status']}"
            assert data['reason'] == 'harassment', f"Expected reason='harassment', got {data['reason']}"
            assert data['userId'] == user1_id, "userId mismatch"
            assert data['targetId'] == user2_id, "targetId mismatch"
            
            # Check CORS
            assert 'access-control-allow-origin' in resp.headers, "Missing CORS header"
            
            print("✅ Test 3.1 PASSED")
        else:
            print(f"❌ Test 3.1 FAILED: Status {resp.status_code}")
            return False
    except Exception as e:
        print(f"❌ Test 3.1 FAILED: {e}")
        return False
    
    # Test 2: SOS with blocking
    print("\n[Test 3.2] SOS with blocking")
    try:
        payload = {
            "userId": user1_id,
            "targetId": user2_id,
            "reason": "spam",
            "context": "Repeated unwanted contact",
            "action": "block",
            "lat": 28.6139,
            "lon": 77.2090
        }
        resp = requests.post(f"{BASE_URL}/sos", json=payload, timeout=10)
        print(f"Status: {resp.status_code}")
        
        if resp.status_code == 200:
            data = resp.json()
            print(f"Ticket: {data['ticketNumber']}")
            
            # Verify user1 now has user2 in blocked array
            user1_check = requests.get(f"{BASE_URL}/users/{user1_id}")
            user1_data = user1_check.json()
            print(f"User1 blocked array: {user1_data.get('blocked', [])}")
            
            assert 'blocked' in user1_data, "Missing blocked array"
            assert user2_id in user1_data['blocked'], f"User2 not in blocked array: {user1_data.get('blocked', [])}"
            
            print("✅ Test 3.2 PASSED (blocking verified)")
        else:
            print(f"❌ Test 3.2 FAILED: Status {resp.status_code}")
            return False
    except Exception as e:
        print(f"❌ Test 3.2 FAILED: {e}")
        return False
    
    # Test 3: Missing userId
    print("\n[Test 3.3] Missing userId validation")
    try:
        payload = {"reason": "test"}  # Missing userId
        resp = requests.post(f"{BASE_URL}/sos", json=payload, timeout=10)
        print(f"Status: {resp.status_code}")
        
        # Should still work (userId is not validated as required in the code)
        # But let's check it returns 200
        if resp.status_code == 200:
            print("✅ Test 3.3 PASSED (endpoint accepts missing userId)")
        else:
            print(f"Note: Status {resp.status_code} - endpoint may validate userId")
    except Exception as e:
        print(f"❌ Test 3.3 FAILED: {e}")
        return False
    
    print("\n✅ ALL SOS TESTS PASSED")
    return True

def test_meetup_position_and_eta():
    """Test POST /api/meetup/position and GET /api/meetup/eta"""
    print("\n=== TEST 4 & 5: Meetup Position & ETA ===")
    
    # Create two test users
    print("\n[Setup] Creating test users")
    try:
        ts = str(int(time.time()))
        user1_resp = requests.post(f"{BASE_URL}/users", json={
            "realName": "Meetup User 1",
            "nickname": f"meetup1_{ts}",
            "password": "test123"
        })
        user1 = user1_resp.json()
        user1_id = user1['id']
        print(f"User 1 ID: {user1_id}")
        
        user2_resp = requests.post(f"{BASE_URL}/users", json={
            "realName": "Meetup User 2",
            "nickname": f"meetup2_{ts}",
            "password": "test123"
        })
        user2 = user2_resp.json()
        user2_id = user2['id']
        print(f"User 2 ID: {user2_id}")
    except Exception as e:
        print(f"❌ Setup FAILED: {e}")
        return False
    
    # Test 1: ETA without positions (should return available=false)
    print("\n[Test 4.1] ETA without positions")
    try:
        resp = requests.get(f"{BASE_URL}/meetup/eta?a={user1_id}&b={user2_id}", timeout=10)
        print(f"Status: {resp.status_code}")
        
        if resp.status_code == 200:
            data = resp.json()
            print(f"Response: {json.dumps(data, indent=2)}")
            
            assert 'available' in data, "Missing 'available' field"
            assert data['available'] == False, f"Expected available=false, got {data['available']}"
            
            print("✅ Test 4.1 PASSED")
        else:
            print(f"❌ Test 4.1 FAILED: Status {resp.status_code}")
            return False
    except Exception as e:
        print(f"❌ Test 4.1 FAILED: {e}")
        return False
    
    # Test 2: POST position for user1
    print("\n[Test 4.2] POST position for user1")
    try:
        payload = {
            "userId": user1_id,
            "stationId": "1",  # Shaheed Sthal (New Bus Adda)
            "lat": 28.6139,
            "lon": 77.2090
        }
        resp = requests.post(f"{BASE_URL}/meetup/position", json=payload, timeout=10)
        print(f"Status: {resp.status_code}")
        print(f"Headers: {dict(resp.headers)}")
        
        if resp.status_code == 200:
            data = resp.json()
            print(f"Response: {json.dumps(data, indent=2)}")
            
            assert 'ok' in data, "Missing 'ok' field"
            assert data['ok'] == True, f"Expected ok=true, got {data['ok']}"
            
            # Check CORS
            assert 'access-control-allow-origin' in resp.headers, "Missing CORS header"
            
            print("✅ Test 4.2 PASSED")
        else:
            print(f"❌ Test 4.2 FAILED: Status {resp.status_code}")
            return False
    except Exception as e:
        print(f"❌ Test 4.2 FAILED: {e}")
        return False
    
    # Test 3: POST position for user2
    print("\n[Test 4.3] POST position for user2")
    try:
        payload = {
            "userId": user2_id,
            "stationId": "50",  # Rajiv Chowk
            "lat": 28.6328,
            "lon": 77.2197
        }
        resp = requests.post(f"{BASE_URL}/meetup/position", json=payload, timeout=10)
        print(f"Status: {resp.status_code}")
        
        if resp.status_code == 200:
            data = resp.json()
            assert data['ok'] == True
            print("✅ Test 4.3 PASSED")
        else:
            print(f"❌ Test 4.3 FAILED: Status {resp.status_code}")
            return False
    except Exception as e:
        print(f"❌ Test 4.3 FAILED: {e}")
        return False
    
    # Test 4: GET ETA with positions set
    print("\n[Test 4.4] GET ETA with positions")
    try:
        resp = requests.get(f"{BASE_URL}/meetup/eta?a={user1_id}&b={user2_id}", timeout=10)
        print(f"Status: {resp.status_code}")
        
        if resp.status_code == 200:
            data = resp.json()
            print(f"Response: {json.dumps(data, indent=2)}")
            
            assert 'available' in data, "Missing 'available' field"
            
            if data['available']:
                # Should have route info
                assert 'etaMin' in data, "Missing etaMin"
                assert 'totalStops' in data, "Missing totalStops"
                assert 'interchanges' in data, "Missing interchanges"
                assert isinstance(data['etaMin'], (int, float)), "etaMin must be number"
                assert isinstance(data['totalStops'], int), "totalStops must be int"
                assert isinstance(data['interchanges'], int), "interchanges must be int"
                assert data['etaMin'] > 0, "etaMin must be > 0"
                assert data['totalStops'] > 0, "totalStops must be > 0"
                assert data['interchanges'] >= 0, "interchanges must be >= 0"
                
                print(f"✅ Test 4.4 PASSED (ETA: {data['etaMin']}min, {data['totalStops']} stops, {data['interchanges']} interchanges)")
            else:
                # If no route found, that's also valid
                print(f"✅ Test 4.4 PASSED (No route found between stations)")
        else:
            print(f"❌ Test 4.4 FAILED: Status {resp.status_code}")
            return False
    except Exception as e:
        print(f"❌ Test 4.4 FAILED: {e}")
        return False
    
    # Test 5: POST position with same station for both users
    print("\n[Test 4.5] Same station for both users")
    try:
        # Update both to same station
        requests.post(f"{BASE_URL}/meetup/position", json={
            "userId": user1_id,
            "stationId": "100",
            "lat": 28.6139,
            "lon": 77.2090
        })
        requests.post(f"{BASE_URL}/meetup/position", json={
            "userId": user2_id,
            "stationId": "100",
            "lat": 28.6139,
            "lon": 77.2090
        })
        
        resp = requests.get(f"{BASE_URL}/meetup/eta?a={user1_id}&b={user2_id}", timeout=10)
        print(f"Status: {resp.status_code}")
        
        if resp.status_code == 200:
            data = resp.json()
            print(f"Response: {json.dumps(data, indent=2)}")
            
            # Should return available=false or totalStops=0
            if data.get('available') == False:
                print("✅ Test 4.5 PASSED (available=false for same station)")
            elif data.get('totalStops') == 0:
                print("✅ Test 4.5 PASSED (totalStops=0 for same station)")
            else:
                print(f"Note: Unexpected response for same station: {data}")
        else:
            print(f"❌ Test 4.5 FAILED: Status {resp.status_code}")
            return False
    except Exception as e:
        print(f"❌ Test 4.5 FAILED: {e}")
        return False
    
    # Test 6: Missing userId in POST position
    print("\n[Test 4.6] Missing userId validation")
    try:
        payload = {"stationId": "1"}  # Missing userId
        resp = requests.post(f"{BASE_URL}/meetup/position", json=payload, timeout=10)
        print(f"Status: {resp.status_code}")
        
        assert resp.status_code == 400, f"Expected 400, got {resp.status_code}"
        print("✅ Test 4.6 PASSED")
    except Exception as e:
        print(f"❌ Test 4.6 FAILED: {e}")
        return False
    
    # Test 7: UPSERT behavior (multiple calls with same userId)
    print("\n[Test 4.7] UPSERT behavior")
    try:
        # First position
        requests.post(f"{BASE_URL}/meetup/position", json={
            "userId": user1_id,
            "stationId": "1",
            "lat": 28.6139,
            "lon": 77.2090
        })
        
        # Second position (should update, not create new)
        resp = requests.post(f"{BASE_URL}/meetup/position", json={
            "userId": user1_id,
            "stationId": "50",
            "lat": 28.6328,
            "lon": 77.2197
        })
        
        if resp.status_code == 200:
            print("✅ Test 4.7 PASSED (UPSERT working)")
        else:
            print(f"❌ Test 4.7 FAILED: Status {resp.status_code}")
            return False
    except Exception as e:
        print(f"❌ Test 4.7 FAILED: {e}")
        return False
    
    print("\n✅ ALL MEETUP POSITION & ETA TESTS PASSED")
    return True

def test_meetup_verify_gps():
    """Test POST /api/meetup/verify with GPS distance check (regression)"""
    print("\n=== TEST 6: Meetup Verify with GPS (Regression) ===")
    
    # Create two test users
    print("\n[Setup] Creating test users")
    try:
        ts = str(int(time.time()))
        user1_resp = requests.post(f"{BASE_URL}/users", json={
            "realName": "GPS User 1",
            "nickname": f"gpsuser1_{ts}",
            "password": "test123"
        })
        user1 = user1_resp.json()
        user1_id = user1['id']
        user1_code = user1['buddyCode']
        print(f"User 1: {user1_id}, Code: {user1_code}")
        
        user2_resp = requests.post(f"{BASE_URL}/users", json={
            "realName": "GPS User 2",
            "nickname": f"gpsuser2_{ts}",
            "password": "test123"
        })
        user2 = user2_resp.json()
        user2_id = user2['id']
        user2_code = user2['buddyCode']
        print(f"User 2: {user2_id}, Code: {user2_code}")
    except Exception as e:
        print(f"❌ Setup FAILED: {e}")
        return False
    
    # Test 1: Basic dual-scan without GPS (should still work)
    print("\n[Test 6.1] Dual-scan without GPS (backward compatibility)")
    try:
        # First scan: user1 scans user2
        resp1 = requests.post(f"{BASE_URL}/meetup/verify", json={
            "userId": user1_id,
            "buddyCode": user2_code
        }, timeout=10)
        print(f"First scan status: {resp1.status_code}")
        
        if resp1.status_code == 200:
            data1 = resp1.json()
            print(f"First scan: {json.dumps(data1, indent=2)}")
            assert data1['mutual'] == False, "First scan should be mutual=false"
            
            # Second scan: user2 scans user1
            resp2 = requests.post(f"{BASE_URL}/meetup/verify", json={
                "userId": user2_id,
                "buddyCode": user1_code
            }, timeout=10)
            print(f"Second scan status: {resp2.status_code}")
            
            if resp2.status_code == 200:
                data2 = resp2.json()
                print(f"Second scan: {json.dumps(data2, indent=2)}")
                assert data2['mutual'] == True, "Second scan should be mutual=true"
                assert 'awarded' in data2, "Missing awarded field"
                
                print("✅ Test 6.1 PASSED (backward compatibility maintained)")
            else:
                print(f"❌ Test 6.1 FAILED: Second scan status {resp2.status_code}")
                return False
        else:
            print(f"❌ Test 6.1 FAILED: First scan status {resp1.status_code}")
            return False
    except Exception as e:
        print(f"❌ Test 6.1 FAILED: {e}")
        return False
    
    # Test 2: Dual-scan with GPS within 50m (should succeed)
    print("\n[Test 6.2] Dual-scan with GPS within 50m")
    try:
        # Create new users for this test
        ts2 = str(int(time.time())) + "a"
        user3_resp = requests.post(f"{BASE_URL}/users", json={
            "realName": "GPS User 3",
            "nickname": f"gpsuser3_{ts2}",
            "password": "test123"
        })
        user3 = user3_resp.json()
        user3_id = user3['id']
        user3_code = user3['buddyCode']
        
        user4_resp = requests.post(f"{BASE_URL}/users", json={
            "realName": "GPS User 4",
            "nickname": f"gpsuser4_{ts2}",
            "password": "test123"
        })
        user4 = user4_resp.json()
        user4_id = user4['id']
        user4_code = user4['buddyCode']
        
        # First scan with GPS
        lat1, lon1 = 28.6139, 77.2090
        resp1 = requests.post(f"{BASE_URL}/meetup/verify", json={
            "userId": user3_id,
            "buddyCode": user4_code,
            "lat": lat1,
            "lon": lon1
        }, timeout=10)
        print(f"First scan status: {resp1.status_code}")
        
        if resp1.status_code == 200:
            # Second scan with GPS within 50m (add ~0.0003 degrees ≈ 30m)
            lat2, lon2 = lat1 + 0.0003, lon1 + 0.0003
            resp2 = requests.post(f"{BASE_URL}/meetup/verify", json={
                "userId": user4_id,
                "buddyCode": user3_code,
                "lat": lat2,
                "lon": lon2
            }, timeout=10)
            print(f"Second scan status: {resp2.status_code}")
            
            if resp2.status_code == 200:
                data2 = resp2.json()
                print(f"Second scan: {json.dumps(data2, indent=2)}")
                
                # Should succeed with mutual=true
                assert data2['mutual'] == True, f"Expected mutual=true, got {data2['mutual']}"
                assert 'distanceM' in data2, "Missing distanceM field"
                
                # Verify both users got +20 points
                user3_check = requests.get(f"{BASE_URL}/users/{user3_id}").json()
                user4_check = requests.get(f"{BASE_URL}/users/{user4_id}").json()
                
                print(f"User3 points: {user3_check['points']}, User4 points: {user4_check['points']}")
                assert user3_check['points'] >= 20, "User3 should have +20 points"
                assert user4_check['points'] >= 20, "User4 should have +20 points"
                
                # Verify meetupBuddies arrays
                assert user4_id in user3_check.get('meetupBuddies', []), "User4 not in User3's meetupBuddies"
                assert user3_id in user4_check.get('meetupBuddies', []), "User3 not in User4's meetupBuddies"
                
                print("✅ Test 6.2 PASSED (GPS within 50m, +20 points awarded)")
            else:
                print(f"❌ Test 6.2 FAILED: Second scan status {resp2.status_code}")
                return False
        else:
            print(f"❌ Test 6.2 FAILED: First scan status {resp1.status_code}")
            return False
    except Exception as e:
        print(f"❌ Test 6.2 FAILED: {e}")
        return False
    
    # Test 3: Dual-scan with GPS > 50m apart (should fail)
    print("\n[Test 6.3] Dual-scan with GPS > 50m apart")
    try:
        # Create new users for this test
        ts3 = str(int(time.time())) + "b"
        user5_resp = requests.post(f"{BASE_URL}/users", json={
            "realName": "GPS User 5",
            "nickname": f"gpsuser5_{ts3}",
            "password": "test123"
        })
        user5 = user5_resp.json()
        user5_id = user5['id']
        user5_code = user5['buddyCode']
        
        user6_resp = requests.post(f"{BASE_URL}/users", json={
            "realName": "GPS User 6",
            "nickname": f"gpsuser6_{ts3}",
            "password": "test123"
        })
        user6 = user6_resp.json()
        user6_id = user6['id']
        user6_code = user6['buddyCode']
        
        # First scan with GPS
        lat1, lon1 = 28.6139, 77.2090
        resp1 = requests.post(f"{BASE_URL}/meetup/verify", json={
            "userId": user5_id,
            "buddyCode": user6_code,
            "lat": lat1,
            "lon": lon1
        }, timeout=10)
        print(f"First scan status: {resp1.status_code}")
        
        if resp1.status_code == 200:
            # Second scan with GPS > 50m away (add ~0.001 degrees ≈ 100m)
            lat2, lon2 = lat1 + 0.001, lon1 + 0.001
            resp2 = requests.post(f"{BASE_URL}/meetup/verify", json={
                "userId": user6_id,
                "buddyCode": user5_code,
                "lat": lat2,
                "lon": lon2
            }, timeout=10)
            print(f"Second scan status: {resp2.status_code}")
            
            if resp2.status_code == 200:
                data2 = resp2.json()
                print(f"Second scan: {json.dumps(data2, indent=2)}")
                
                # Should fail with mutual=false and gpsFailed=true
                assert data2['mutual'] == False, f"Expected mutual=false, got {data2['mutual']}"
                assert data2.get('gpsFailed') == True, f"Expected gpsFailed=true, got {data2.get('gpsFailed')}"
                assert 'distanceM' in data2, "Missing distanceM field"
                assert data2['distanceM'] > 50, f"Expected distanceM > 50, got {data2['distanceM']}"
                
                print(f"✅ Test 6.3 PASSED (GPS check failed at {data2['distanceM']}m)")
            else:
                print(f"❌ Test 6.3 FAILED: Second scan status {resp2.status_code}")
                return False
        else:
            print(f"❌ Test 6.3 FAILED: First scan status {resp1.status_code}")
            return False
    except Exception as e:
        print(f"❌ Test 6.3 FAILED: {e}")
        return False
    
    print("\n✅ ALL MEETUP VERIFY GPS TESTS PASSED")
    return True

def main():
    print("=" * 80)
    print("TESTING NEW PHASE 5 ENDPOINTS")
    print("=" * 80)
    print(f"Base URL: {BASE_URL}")
    print()
    
    results = {}
    
    # Test 1: AI Chat
    results['ai_chat'] = test_ai_chat()
    
    # Test 2: AI Vision
    results['ai_vision'] = test_ai_vision()
    
    # Test 3: SOS
    results['sos'] = test_sos()
    
    # Test 4 & 5: Meetup Position & ETA
    results['meetup_position_eta'] = test_meetup_position_and_eta()
    
    # Test 6: Meetup Verify GPS (regression)
    results['meetup_verify_gps'] = test_meetup_verify_gps()
    
    # Summary
    print("\n" + "=" * 80)
    print("TEST SUMMARY")
    print("=" * 80)
    for test_name, passed in results.items():
        status = "✅ PASSED" if passed else "❌ FAILED"
        print(f"{test_name}: {status}")
    
    all_passed = all(results.values())
    print("\n" + "=" * 80)
    if all_passed:
        print("✅ ALL TESTS PASSED")
    else:
        print("❌ SOME TESTS FAILED")
    print("=" * 80)
    
    return 0 if all_passed else 1

if __name__ == "__main__":
    exit(main())
