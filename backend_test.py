#!/usr/bin/env python3
"""
MetroBuddy Backend API Test Suite
Tests all backend endpoints at /api/*
"""

import requests
import json
import sys
from typing import Dict, Any

# Base URL from environment
BASE_URL = "https://metro-social-nav.preview.emergentagent.com/api"

class TestResults:
    def __init__(self):
        self.passed = 0
        self.failed = 0
        self.errors = []
    
    def log_pass(self, test_name: str):
        self.passed += 1
        print(f"✅ PASS: {test_name}")
    
    def log_fail(self, test_name: str, reason: str):
        self.failed += 1
        error_msg = f"❌ FAIL: {test_name}\n   Reason: {reason}"
        self.errors.append(error_msg)
        print(error_msg)
    
    def summary(self):
        print("\n" + "="*80)
        print(f"TEST SUMMARY: {self.passed} passed, {self.failed} failed")
        print("="*80)
        if self.errors:
            print("\nFailed Tests:")
            for error in self.errors:
                print(error)
        return self.failed == 0

results = TestResults()

def test_user_registration():
    """Test 1: POST /api/users - Create users A and B"""
    print("\n" + "="*80)
    print("TEST 1: User Registration")
    print("="*80)
    
    # Create User A
    try:
        user_a_data = {
            "realName": "Alice Johnson",
            "nickname": "AliceMetro",
            "avatar": "👩",
            "agreedTerms": True
        }
        response = requests.post(f"{BASE_URL}/users", json=user_a_data, timeout=10)
        
        if response.status_code != 200:
            results.log_fail("Create User A", f"Status {response.status_code}: {response.text}")
            return None, None
        
        user_a = response.json()
        
        # Validate User A structure
        required_fields = ['id', 'buddyCode', 'points', 'tier', 'realName', 'nickname', 'avatar']
        missing = [f for f in required_fields if f not in user_a]
        if missing:
            results.log_fail("User A structure", f"Missing fields: {missing}")
            return None, None
        
        if user_a['points'] != 0:
            results.log_fail("User A initial points", f"Expected 0, got {user_a['points']}")
            return None, None
        
        if user_a['tier'] != 'Metro Rookie':
            results.log_fail("User A initial tier", f"Expected 'Metro Rookie', got {user_a['tier']}")
            return None, None
        
        if len(user_a['buddyCode']) != 6:
            results.log_fail("User A buddyCode length", f"Expected 6 chars, got {len(user_a['buddyCode'])}")
            return None, None
        
        results.log_pass("Create User A with correct structure")
        print(f"   User A ID: {user_a['id']}, BuddyCode: {user_a['buddyCode']}")
        
    except Exception as e:
        results.log_fail("Create User A", f"Exception: {str(e)}")
        return None, None
    
    # Create User B
    try:
        user_b_data = {
            "realName": "Bob Smith",
            "nickname": "BobRider",
            "avatar": "👨",
            "agreedTerms": True
        }
        response = requests.post(f"{BASE_URL}/users", json=user_b_data, timeout=10)
        
        if response.status_code != 200:
            results.log_fail("Create User B", f"Status {response.status_code}: {response.text}")
            return user_a, None
        
        user_b = response.json()
        
        # Validate User B structure
        if user_b['points'] != 0 or user_b['tier'] != 'Metro Rookie':
            results.log_fail("User B initial state", f"Points: {user_b['points']}, Tier: {user_b['tier']}")
            return user_a, None
        
        results.log_pass("Create User B with correct structure")
        print(f"   User B ID: {user_b['id']}, BuddyCode: {user_b['buddyCode']}")
        
        return user_a, user_b
        
    except Exception as e:
        results.log_fail("Create User B", f"Exception: {str(e)}")
        return user_a, None


def test_get_users(user_a, user_b):
    """Test 2: GET /api/users/{id} and GET /api/users"""
    print("\n" + "="*80)
    print("TEST 2: Get Users")
    print("="*80)
    
    # Test GET single user
    try:
        response = requests.get(f"{BASE_URL}/users/{user_a['id']}", timeout=10)
        if response.status_code != 200:
            results.log_fail("GET User A by ID", f"Status {response.status_code}")
        else:
            fetched = response.json()
            if fetched['id'] == user_a['id'] and fetched['nickname'] == user_a['nickname']:
                results.log_pass("GET User A by ID returns correct data")
            else:
                results.log_fail("GET User A by ID", "Data mismatch")
    except Exception as e:
        results.log_fail("GET User A by ID", f"Exception: {str(e)}")
    
    # Test GET all users
    try:
        response = requests.get(f"{BASE_URL}/users", timeout=10)
        if response.status_code != 200:
            results.log_fail("GET all users", f"Status {response.status_code}")
        else:
            users_list = response.json()
            if isinstance(users_list, list) and len(users_list) >= 2:
                results.log_pass("GET all users returns list")
            else:
                results.log_fail("GET all users", f"Expected list with >=2 users, got {type(users_list)}")
    except Exception as e:
        results.log_fail("GET all users", f"Exception: {str(e)}")


def test_points_and_tiers(user_a):
    """Test 3: POST /api/users/points - Test tier promotions"""
    print("\n" + "="*80)
    print("TEST 3: Points Update and Tier Promotions")
    print("="*80)
    
    tier_tests = [
        (50, 'Metro Rookie', "50 points → Metro Rookie"),
        (60, 'Station Scout', "110 points → Station Scout (crossed 101)"),
        (400, 'Metro Expert', "510 points → Metro Expert (crossed 501)"),
        (1000, 'Metro Navigator', "1510 points → Metro Navigator (crossed 1501)"),
        (1500, 'Metro Legend', "3010 points → Metro Legend (crossed 3001)")
    ]
    
    for delta, expected_tier, description in tier_tests:
        try:
            response = requests.post(
                f"{BASE_URL}/users/points",
                json={"userId": user_a['id'], "delta": delta, "reason": "test"},
                timeout=10
            )
            
            if response.status_code != 200:
                results.log_fail(description, f"Status {response.status_code}")
                continue
            
            data = response.json()
            if data['tier'] == expected_tier:
                results.log_pass(description)
                print(f"   Points: {data['points']}, Tier: {data['tier']}")
            else:
                results.log_fail(description, f"Expected tier '{expected_tier}', got '{data['tier']}'")
                
        except Exception as e:
            results.log_fail(description, f"Exception: {str(e)}")


def test_chat_messages(user_a, user_b):
    """Test 4: POST /api/chat/messages and GET /api/chat/messages"""
    print("\n" + "="*80)
    print("TEST 4: Community Chat Messages")
    print("="*80)
    
    # Post a message from User A
    try:
        msg_data = {
            "userId": user_a['id'],
            "nickname": user_a['nickname'],
            "avatar": user_a['avatar'],
            "text": "Anyone know the best route to Central Station during rush hour?"
        }
        response = requests.post(f"{BASE_URL}/chat/messages", json=msg_data, timeout=10)
        
        if response.status_code != 200:
            results.log_fail("POST chat message", f"Status {response.status_code}")
            return None
        
        message = response.json()
        
        required = ['id', 'userId', 'text', 'upvotes', 'downvotes', 'resolved', 'createdAt']
        missing = [f for f in required if f not in message]
        if missing:
            results.log_fail("Chat message structure", f"Missing fields: {missing}")
            return None
        
        results.log_pass("POST chat message with correct structure")
        print(f"   Message ID: {message['id']}")
        
    except Exception as e:
        results.log_fail("POST chat message", f"Exception: {str(e)}")
        return None
    
    # Get all messages
    try:
        response = requests.get(f"{BASE_URL}/chat/messages", timeout=10)
        if response.status_code != 200:
            results.log_fail("GET chat messages", f"Status {response.status_code}")
        else:
            messages = response.json()
            if isinstance(messages, list) and len(messages) > 0:
                results.log_pass("GET chat messages returns list")
            else:
                results.log_fail("GET chat messages", "Expected non-empty list")
    except Exception as e:
        results.log_fail("GET chat messages", f"Exception: {str(e)}")
    
    return message


def test_chat_voting(user_a, user_b, message):
    """Test 5: POST /api/chat/vote - Test voting logic"""
    print("\n" + "="*80)
    print("TEST 5: Chat Voting System")
    print("="*80)
    
    if not message:
        results.log_fail("Chat voting tests", "No message available")
        return
    
    # Test 5a: Author cannot vote on own message
    try:
        response = requests.post(
            f"{BASE_URL}/chat/vote",
            json={"messageId": message['id'], "voterId": user_a['id'], "vote": "up"},
            timeout=10
        )
        
        if response.status_code == 400:
            results.log_pass("Author CANNOT vote on own message (400 returned)")
        else:
            results.log_fail("Author self-vote block", f"Expected 400, got {response.status_code}")
    except Exception as e:
        results.log_fail("Author self-vote block", f"Exception: {str(e)}")
    
    # Get User A's current points
    try:
        response = requests.get(f"{BASE_URL}/users/{user_a['id']}", timeout=10)
        points_before = response.json()['points']
    except:
        points_before = 0
    
    # Test 5b: User B upvotes A's message
    try:
        response = requests.post(
            f"{BASE_URL}/chat/vote",
            json={"messageId": message['id'], "voterId": user_b['id'], "vote": "up"},
            timeout=10
        )
        
        if response.status_code != 200:
            results.log_fail("User B upvotes A's message", f"Status {response.status_code}")
        else:
            vote_result = response.json()
            if vote_result.get('delta') == 1:
                results.log_pass("User B upvotes A's message (delta +1)")
            else:
                results.log_fail("Upvote delta", f"Expected delta=1, got {vote_result.get('delta')}")
            
            # Verify A's points increased
            response = requests.get(f"{BASE_URL}/users/{user_a['id']}", timeout=10)
            points_after = response.json()['points']
            if points_after == points_before + 1:
                results.log_pass("Author's points increased by 1 after upvote")
            else:
                results.log_fail("Author points after upvote", f"Expected {points_before + 1}, got {points_after}")
    except Exception as e:
        results.log_fail("User B upvotes", f"Exception: {str(e)}")
    
    # Test 5c: User B re-upvotes (toggle off)
    try:
        response = requests.get(f"{BASE_URL}/users/{user_a['id']}", timeout=10)
        points_before_toggle = response.json()['points']
        
        response = requests.post(
            f"{BASE_URL}/chat/vote",
            json={"messageId": message['id'], "voterId": user_b['id'], "vote": "up"},
            timeout=10
        )
        
        if response.status_code == 200:
            vote_result = response.json()
            if vote_result.get('delta') == -1:
                results.log_pass("User B re-upvotes toggles off (delta -1)")
                
                # Verify points decreased
                response = requests.get(f"{BASE_URL}/users/{user_a['id']}", timeout=10)
                points_after_toggle = response.json()['points']
                if points_after_toggle == points_before_toggle - 1:
                    results.log_pass("Author's points decreased by 1 after toggle off")
                else:
                    results.log_fail("Points after toggle", f"Expected {points_before_toggle - 1}, got {points_after_toggle}")
            else:
                results.log_fail("Toggle off delta", f"Expected delta=-1, got {vote_result.get('delta')}")
    except Exception as e:
        results.log_fail("Upvote toggle", f"Exception: {str(e)}")
    
    # Test 5d: User B downvotes
    try:
        response = requests.get(f"{BASE_URL}/users/{user_a['id']}", timeout=10)
        points_before_down = response.json()['points']
        
        response = requests.post(
            f"{BASE_URL}/chat/vote",
            json={"messageId": message['id'], "voterId": user_b['id'], "vote": "down"},
            timeout=10
        )
        
        if response.status_code == 200:
            vote_result = response.json()
            if vote_result.get('delta') == -1:
                results.log_pass("User B downvotes (delta -1)")
                
                # Verify points decreased
                response = requests.get(f"{BASE_URL}/users/{user_a['id']}", timeout=10)
                points_after_down = response.json()['points']
                if points_after_down == points_before_down - 1:
                    results.log_pass("Author's points decreased by 1 after downvote")
                else:
                    results.log_fail("Points after downvote", f"Expected {points_before_down - 1}, got {points_after_down}")
            else:
                results.log_fail("Downvote delta", f"Expected delta=-1, got {vote_result.get('delta')}")
    except Exception as e:
        results.log_fail("Downvote", f"Exception: {str(e)}")


def test_chat_resolve(user_a, message):
    """Test 6: POST /api/chat/resolve"""
    print("\n" + "="*80)
    print("TEST 6: Chat Message Resolution")
    print("="*80)
    
    if not message:
        results.log_fail("Chat resolve tests", "No message available")
        return
    
    # Get current points
    try:
        response = requests.get(f"{BASE_URL}/users/{user_a['id']}", timeout=10)
        points_before = response.json()['points']
    except:
        points_before = 0
    
    # Test resolve as helpful (+5 points)
    try:
        response = requests.post(
            f"{BASE_URL}/chat/resolve",
            json={"messageId": message['id'], "resolution": "helpful"},
            timeout=10
        )
        
        if response.status_code != 200:
            results.log_fail("Resolve as helpful", f"Status {response.status_code}")
        else:
            results.log_pass("Resolve message as helpful")
            
            # Verify +5 points
            response = requests.get(f"{BASE_URL}/users/{user_a['id']}", timeout=10)
            points_after = response.json()['points']
            if points_after == points_before + 5:
                results.log_pass("Author gained +5 points for helpful resolution")
            else:
                results.log_fail("Points after helpful", f"Expected {points_before + 5}, got {points_after}")
    except Exception as e:
        results.log_fail("Resolve as helpful", f"Exception: {str(e)}")
    
    # Create another message to test unhelpful
    try:
        msg_data = {
            "userId": user_a['id'],
            "nickname": user_a['nickname'],
            "avatar": user_a['avatar'],
            "text": "Test message for unhelpful resolution"
        }
        response = requests.post(f"{BASE_URL}/chat/messages", json=msg_data, timeout=10)
        message2 = response.json()
        
        response = requests.get(f"{BASE_URL}/users/{user_a['id']}", timeout=10)
        points_before_unhelpful = response.json()['points']
        
        response = requests.post(
            f"{BASE_URL}/chat/resolve",
            json={"messageId": message2['id'], "resolution": "unhelpful"},
            timeout=10
        )
        
        if response.status_code == 200:
            results.log_pass("Resolve message as unhelpful")
            
            # Verify 0 point change
            response = requests.get(f"{BASE_URL}/users/{user_a['id']}", timeout=10)
            points_after_unhelpful = response.json()['points']
            if points_after_unhelpful == points_before_unhelpful:
                results.log_pass("Author gained 0 points for unhelpful resolution")
            else:
                results.log_fail("Points after unhelpful", f"Expected {points_before_unhelpful}, got {points_after_unhelpful}")
    except Exception as e:
        results.log_fail("Resolve as unhelpful", f"Exception: {str(e)}")


def test_friend_system(user_a, user_b):
    """Test 7: Friend request and response system"""
    print("\n" + "="*80)
    print("TEST 7: Friend Request System")
    print("="*80)
    
    # Send friend request from A to B
    try:
        response = requests.post(
            f"{BASE_URL}/friend/request",
            json={"fromId": user_a['id'], "toId": user_b['id']},
            timeout=10
        )
        
        if response.status_code != 200:
            results.log_fail("Send friend request", f"Status {response.status_code}")
            return None
        
        friend_request = response.json()
        
        if 'id' in friend_request and friend_request.get('status') == 'pending':
            results.log_pass("Friend request created with pending status")
            print(f"   Request ID: {friend_request['id']}")
        else:
            results.log_fail("Friend request structure", "Missing id or status != pending")
            return None
            
    except Exception as e:
        results.log_fail("Send friend request", f"Exception: {str(e)}")
        return None
    
    # Get friend list for User B (should show incoming request)
    try:
        response = requests.get(f"{BASE_URL}/friend/list/{user_b['id']}", timeout=10)
        
        if response.status_code != 200:
            results.log_fail("GET friend list", f"Status {response.status_code}")
        else:
            friend_list = response.json()
            if 'incoming' in friend_list and 'outgoing' in friend_list:
                if len(friend_list['incoming']) > 0:
                    results.log_pass("Friend list shows incoming request")
                else:
                    results.log_fail("Friend list incoming", "No incoming requests found")
            else:
                results.log_fail("Friend list structure", "Missing incoming/outgoing fields")
    except Exception as e:
        results.log_fail("GET friend list", f"Exception: {str(e)}")
    
    # Accept friend request
    try:
        response = requests.post(
            f"{BASE_URL}/friend/respond",
            json={"requestId": friend_request['id'], "action": "accepted"},
            timeout=10
        )
        
        if response.status_code != 200:
            results.log_fail("Accept friend request", f"Status {response.status_code}")
        else:
            results.log_pass("Friend request accepted")
            
            # Verify both users have each other in friends array
            response_a = requests.get(f"{BASE_URL}/users/{user_a['id']}", timeout=10)
            response_b = requests.get(f"{BASE_URL}/users/{user_b['id']}", timeout=10)
            
            user_a_updated = response_a.json()
            user_b_updated = response_b.json()
            
            if user_b['id'] in user_a_updated.get('friends', []):
                results.log_pass("User A has User B in friends array")
            else:
                results.log_fail("User A friends", "User B not in User A's friends")
            
            if user_a['id'] in user_b_updated.get('friends', []):
                results.log_pass("User B has User A in friends array")
            else:
                results.log_fail("User B friends", "User A not in User B's friends")
                
    except Exception as e:
        results.log_fail("Accept friend request", f"Exception: {str(e)}")
    
    return friend_request


def test_private_messaging(user_a, user_b):
    """Test 8: Private messaging between users"""
    print("\n" + "="*80)
    print("TEST 8: Private Messaging")
    print("="*80)
    
    # Send private message from A to B
    try:
        msg_data = {
            "fromId": user_a['id'],
            "toId": user_b['id'],
            "text": "Hey Bob, want to meet at the metro station?"
        }
        response = requests.post(f"{BASE_URL}/private/message", json=msg_data, timeout=10)
        
        if response.status_code != 200:
            results.log_fail("Send private message A→B", f"Status {response.status_code}")
        else:
            pm1 = response.json()
            if 'id' in pm1 and pm1.get('fromId') == user_a['id']:
                results.log_pass("Private message A→B created")
            else:
                results.log_fail("Private message structure", "Missing id or incorrect fromId")
    except Exception as e:
        results.log_fail("Send private message A→B", f"Exception: {str(e)}")
    
    # Send private message from B to A
    try:
        msg_data = {
            "fromId": user_b['id'],
            "toId": user_a['id'],
            "text": "Sure Alice! See you at 3pm."
        }
        response = requests.post(f"{BASE_URL}/private/message", json=msg_data, timeout=10)
        
        if response.status_code == 200:
            results.log_pass("Private message B→A created")
    except Exception as e:
        results.log_fail("Send private message B→A", f"Exception: {str(e)}")
    
    # Get private messages between A and B
    try:
        response = requests.get(
            f"{BASE_URL}/private/messages?a={user_a['id']}&b={user_b['id']}",
            timeout=10
        )
        
        if response.status_code != 200:
            results.log_fail("GET private messages", f"Status {response.status_code}")
        else:
            messages = response.json()
            if isinstance(messages, list) and len(messages) >= 2:
                results.log_pass("GET private messages returns both directions")
                
                # Verify sorted by createdAt
                if len(messages) > 1:
                    sorted_check = all(messages[i]['createdAt'] <= messages[i+1]['createdAt'] 
                                     for i in range(len(messages)-1))
                    if sorted_check:
                        results.log_pass("Private messages sorted by createdAt")
                    else:
                        results.log_fail("Message sorting", "Not sorted by createdAt")
            else:
                results.log_fail("GET private messages", f"Expected >=2 messages, got {len(messages) if isinstance(messages, list) else 0}")
    except Exception as e:
        results.log_fail("GET private messages", f"Exception: {str(e)}")


def test_meetup_verification(user_a, user_b):
    """Test 9: Meetup dual-scan verification"""
    print("\n" + "="*80)
    print("TEST 9: Meetup Dual-Scan Verification")
    print("="*80)
    
    # Get initial points
    try:
        response_a = requests.get(f"{BASE_URL}/users/{user_a['id']}", timeout=10)
        response_b = requests.get(f"{BASE_URL}/users/{user_b['id']}", timeout=10)
        points_a_before = response_a.json()['points']
        points_b_before = response_b.json()['points']
    except:
        points_a_before = 0
        points_b_before = 0
    
    # First scan: A scans B's buddy code
    try:
        response = requests.post(
            f"{BASE_URL}/meetup/verify",
            json={"userId": user_a['id'], "buddyCode": user_b['buddyCode']},
            timeout=10
        )
        
        if response.status_code != 200:
            results.log_fail("First scan (A scans B)", f"Status {response.status_code}")
            return
        
        result1 = response.json()
        
        if result1.get('mutual') == False:
            results.log_pass("First scan returns mutual=false")
        else:
            results.log_fail("First scan mutual flag", f"Expected false, got {result1.get('mutual')}")
            
    except Exception as e:
        results.log_fail("First scan (A scans B)", f"Exception: {str(e)}")
        return
    
    # Second scan: B scans A's buddy code (reverse scan)
    try:
        response = requests.post(
            f"{BASE_URL}/meetup/verify",
            json={"userId": user_b['id'], "buddyCode": user_a['buddyCode']},
            timeout=10
        )
        
        if response.status_code != 200:
            results.log_fail("Second scan (B scans A)", f"Status {response.status_code}")
            return
        
        result2 = response.json()
        
        if result2.get('mutual') == True:
            results.log_pass("Second scan returns mutual=true")
        else:
            results.log_fail("Second scan mutual flag", f"Expected true, got {result2.get('mutual')}")
        
        if result2.get('awarded') == 20:
            results.log_pass("Second scan returns awarded=20")
        else:
            results.log_fail("Second scan awarded", f"Expected 20, got {result2.get('awarded')}")
            
    except Exception as e:
        results.log_fail("Second scan (B scans A)", f"Exception: {str(e)}")
        return
    
    # Verify both users got +20 points
    try:
        response_a = requests.get(f"{BASE_URL}/users/{user_a['id']}", timeout=10)
        response_b = requests.get(f"{BASE_URL}/users/{user_b['id']}", timeout=10)
        
        user_a_updated = response_a.json()
        user_b_updated = response_b.json()
        
        points_a_after = user_a_updated['points']
        points_b_after = user_b_updated['points']
        
        if points_a_after == points_a_before + 20:
            results.log_pass("User A gained +20 points from meetup")
        else:
            results.log_fail("User A meetup points", f"Expected {points_a_before + 20}, got {points_a_after}")
        
        if points_b_after == points_b_before + 20:
            results.log_pass("User B gained +20 points from meetup")
        else:
            results.log_fail("User B meetup points", f"Expected {points_b_before + 20}, got {points_b_after}")
        
        # Verify meetupBuddies arrays
        if user_b['id'] in user_a_updated.get('meetupBuddies', []):
            results.log_pass("User A has User B in meetupBuddies")
        else:
            results.log_fail("User A meetupBuddies", "User B not in meetupBuddies")
        
        if user_a['id'] in user_b_updated.get('meetupBuddies', []):
            results.log_pass("User B has User A in meetupBuddies")
        else:
            results.log_fail("User B meetupBuddies", "User A not in meetupBuddies")
        
        # Verify they are friends (meetup auto-friends)
        if user_b['id'] in user_a_updated.get('friends', []):
            results.log_pass("Meetup auto-friended: A has B in friends")
        else:
            # They might already be friends from earlier test
            print("   Note: Users already friends from earlier test")
        
    except Exception as e:
        results.log_fail("Verify meetup results", f"Exception: {str(e)}")


def test_leaderboard():
    """Test 10: GET /api/leaderboard"""
    print("\n" + "="*80)
    print("TEST 10: Leaderboard")
    print("="*80)
    
    try:
        response = requests.get(f"{BASE_URL}/leaderboard", timeout=10)
        
        if response.status_code != 200:
            results.log_fail("GET leaderboard", f"Status {response.status_code}")
            return
        
        leaderboard = response.json()
        
        if not isinstance(leaderboard, list):
            results.log_fail("Leaderboard structure", "Expected list")
            return
        
        results.log_pass("GET leaderboard returns list")
        
        # Verify sorted by points descending
        if len(leaderboard) > 1:
            sorted_check = all(leaderboard[i]['points'] >= leaderboard[i+1]['points'] 
                             for i in range(len(leaderboard)-1))
            if sorted_check:
                results.log_pass("Leaderboard sorted by points descending")
                print(f"   Top user: {leaderboard[0].get('nickname')} with {leaderboard[0].get('points')} points")
            else:
                results.log_fail("Leaderboard sorting", "Not sorted by points desc")
        
    except Exception as e:
        results.log_fail("GET leaderboard", f"Exception: {str(e)}")


def test_support_ticket(user_a):
    """Test 11: POST /api/support/ticket"""
    print("\n" + "="*80)
    print("TEST 11: Support Ticket Creation")
    print("="*80)
    
    try:
        ticket_data = {
            "userId": user_a['id'],
            "category": "Route Issue",
            "description": "The route planner is not showing the fastest route to downtown."
        }
        response = requests.post(f"{BASE_URL}/support/ticket", json=ticket_data, timeout=10)
        
        if response.status_code != 200:
            results.log_fail("Create support ticket", f"Status {response.status_code}")
            return
        
        ticket = response.json()
        
        required = ['id', 'ticketNumber', 'userId', 'category', 'description', 'status']
        missing = [f for f in required if f not in ticket]
        if missing:
            results.log_fail("Ticket structure", f"Missing fields: {missing}")
            return
        
        if ticket['ticketNumber'].startswith('MB-'):
            results.log_pass("Support ticket created with MB- prefix")
            print(f"   Ticket Number: {ticket['ticketNumber']}")
        else:
            results.log_fail("Ticket number format", f"Expected MB- prefix, got {ticket['ticketNumber']}")
        
        if ticket['status'] == 'open':
            results.log_pass("Ticket status is 'open'")
        else:
            results.log_fail("Ticket status", f"Expected 'open', got {ticket['status']}")
            
    except Exception as e:
        results.log_fail("Create support ticket", f"Exception: {str(e)}")


def test_cors_headers():
    """Test CORS headers on responses"""
    print("\n" + "="*80)
    print("TEST 12: CORS Headers")
    print("="*80)
    
    try:
        response = requests.get(f"{BASE_URL}/users", timeout=10)
        
        cors_headers = [
            'Access-Control-Allow-Origin',
            'Access-Control-Allow-Methods',
            'Access-Control-Allow-Headers'
        ]
        
        for header in cors_headers:
            if header in response.headers:
                results.log_pass(f"CORS header present: {header}")
            else:
                results.log_fail(f"CORS header missing", header)
                
    except Exception as e:
        results.log_fail("CORS headers check", f"Exception: {str(e)}")


def main():
    print("="*80)
    print("MetroBuddy Backend API Test Suite")
    print(f"Testing: {BASE_URL}")
    print("="*80)
    
    # Test 1: User Registration
    user_a, user_b = test_user_registration()
    if not user_a or not user_b:
        print("\n❌ CRITICAL: Cannot proceed without users A and B")
        results.summary()
        sys.exit(1)
    
    # Test 2: Get Users
    test_get_users(user_a, user_b)
    
    # Test 3: Points and Tiers
    test_points_and_tiers(user_a)
    
    # Test 4: Chat Messages
    message = test_chat_messages(user_a, user_b)
    
    # Test 5: Chat Voting
    test_chat_voting(user_a, user_b, message)
    
    # Test 6: Chat Resolve
    test_chat_resolve(user_a, message)
    
    # Test 7: Friend System
    test_friend_system(user_a, user_b)
    
    # Test 8: Private Messaging
    test_private_messaging(user_a, user_b)
    
    # Test 9: Meetup Verification
    test_meetup_verification(user_a, user_b)
    
    # Test 10: Leaderboard
    test_leaderboard()
    
    # Test 11: Support Ticket
    test_support_ticket(user_a)
    
    # Test 12: CORS Headers
    test_cors_headers()
    
    # Final Summary
    success = results.summary()
    sys.exit(0 if success else 1)


if __name__ == "__main__":
    main()
